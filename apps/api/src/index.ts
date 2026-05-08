/** Toll Collection API Server */
import express from 'express';
import cors from 'cors';
import { createClient, Client } from '@libsql/client';
import 'dotenv/config'; // To load .env file for local development

const app = express();
const port = 3001;

app.use(cors());
app.use(express.json());

let db: Client;

// Automatically initialize the SQLite database and tables
async function initializeDatabase() {
  try {
    if (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN) {
      throw new Error('Turso database URL and auth token must be set in environment variables.');
    }

    db = createClient({
      url: process.env.TURSO_DATABASE_URL,
      authToken: process.env.TURSO_AUTH_TOKEN,
    });

    await db.execute(`
      CREATE TABLE IF NOT EXISTS toll_collection (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          vehicle_no TEXT NOT NULL,
          toll_amount REAL NOT NULL,
          payment_mode TEXT NOT NULL,
          booth_no TEXT NOT NULL,
          overload_fee REAL NOT NULL DEFAULT 0.00,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS toll_collection_cash_reports (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          vehicle_no TEXT NOT NULL,
          toll_amount REAL NOT NULL,
          overload_fee REAL NOT NULL DEFAULT 0.00,
          booth_no TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS toll_collection_online_reports (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          vehicle_no TEXT NOT NULL,
          toll_amount REAL NOT NULL,
          overload_fee REAL NOT NULL DEFAULT 0.00,
          booth_no TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT UNIQUE NOT NULL,
          password TEXT NOT NULL
      );
    `);

    // Insert a default admin user if the table is empty
    const { rows } = await db.execute('SELECT COUNT(*) as count FROM users');
    const userCount = rows[0].count as number;
    if (userCount === 0) {
      await db.execute({
        sql: 'INSERT INTO users (username, password) VALUES (?, ?)',
        args: ['admin', 'admin'],
      });
    }
    
    console.log('Turso Database and tables initialized successfully!');
  } catch (error) {
    console.error('CRITICAL: Failed to initialize Turso database.', error);
  }
}

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const rs = await db.execute({
      sql: 'SELECT * FROM users WHERE username = ? AND password = ?',
      args: [username, password],
    });

    if (rs.rows.length > 0) {
      const user = rs.rows[0];
      res.json({ success: true, username: user.username as string });
    } else {
      res.status(401).json({ success: false, message: 'Invalid username or password' });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

app.post('/api/toll-collection', async (req, res) => {
  if (!db) {
    return res.status(500).json({ success: false, message: 'Database not initialized.' });
  }
  try {
    const { vehicle_no, toll_amount, payment_mode, booth_no, overload_fee = 0.00 } = req.body;

    // Calculate IST directly
    const now = new Date();
    const currentIstTime = now.toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).replace('T', ' '); 

    // Using a transaction for atomicity
    const tx = await db.transaction();
    try {
        // 1. Insert into main table
        await tx.execute({
            sql: `INSERT INTO toll_collection (vehicle_no, toll_amount, payment_mode, booth_no, overload_fee, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
            args: [vehicle_no, toll_amount, payment_mode, booth_no, overload_fee, currentIstTime]
        });

        // 2. Insert into respective report tables
        if (payment_mode === 'Cash') {
            await tx.execute({
                sql: `INSERT INTO toll_collection_cash_reports (vehicle_no, toll_amount, overload_fee, booth_no, created_at) VALUES (?, ?, ?, ?, ?)`,
                args: [vehicle_no, toll_amount, overload_fee, booth_no, currentIstTime]
            });
        } else if (payment_mode === 'Online') {
            await tx.execute({
                sql: `INSERT INTO toll_collection_online_reports (vehicle_no, toll_amount, overload_fee, booth_no, created_at) VALUES (?, ?, ?, ?, ?)`,
                args: [vehicle_no, toll_amount, overload_fee, booth_no, currentIstTime]
            });
        }
        await tx.commit();
    } catch (err) {
        await tx.rollback();
        throw err; // Re-throw to be caught by outer catch block
    }

    res.status(200).json({ success: true, message: 'Toll data recorded successfully!' });
  } catch (error) {
    console.error('Failed to insert toll collection data:', error);
    res.status(500).json({ success: false, message: 'Internal server error', error: error instanceof Error ? error.message : String(error) });
  }
});

app.get('/api/toll-reports', async (req, res) => {
  if (!db) {
    return res.status(500).json({ success: false, message: 'Database not initialized.' });
  }
  try {
    const { report_type, date_from, date_to, payment_mode_filter, lane_filter } = req.query;

    let whereClause = "DATE(created_at) BETWEEN ? AND ?";
    const params: any[] = [date_from, date_to];

    if (payment_mode_filter && payment_mode_filter !== 'All') {
      whereClause += " AND payment_mode = ?";
      params.push(payment_mode_filter);
    }

    if (lane_filter && lane_filter !== 'All') {
      whereClause += " AND booth_no = ?";
      params.push(lane_filter);
    }

    let query = "";
    if (report_type === 'daily') {
      query = `SELECT vehicle_no, toll_amount, payment_mode, booth_no, created_at FROM toll_collection WHERE ${whereClause} ORDER BY created_at ASC`;
    } else {
      // SQLite uses strftime instead of DATE_FORMAT for grouping by month
      let selectFields = `strftime('%Y-%m', created_at) as created_at, 'N/A' as vehicle_no, SUM(toll_amount) as toll_amount, 'Mixed' as payment_mode`;
      let groupByClause = `strftime('%Y-%m', created_at)`;

      if (lane_filter !== 'All') {
        selectFields += `, booth_no`;
        groupByClause += `, booth_no`;
      } else {
        selectFields += `, 'All Lanes' as booth_no`;
      }
      query = `SELECT ${selectFields} FROM toll_collection WHERE ${whereClause} GROUP BY ${groupByClause} ORDER BY created_at ASC`;
    }

    const { rows } = await db.execute({ sql: query, args: params });
    res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error('Failed to fetch report data:', error);
    res.status(500).json({ success: false, message: 'Internal server error', error: error instanceof Error ? error.message : String(error) });
  }
});

initializeDatabase().then(() => {
    app.listen(port, () => console.log(`Backend API listening at http://localhost:${port}`));
});