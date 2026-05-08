import express, { Request, Response } from 'express'
import jwt from 'jsonwebtoken'

const app = express()
app.use(express.json())

const PORT = process.env.PRINT_AGENT_PORT ? Number(process.env.PRINT_AGENT_PORT) : 17890

// In-memory printers and queue (placeholder)
const printers = [{ id: 'net-1', name: 'Network Printer 1', type: 'network' }]
const queue: Array<any> = []

function validateSignedToken(token?: string) {
  if (!token) return false
  try {
    // In real implementation use SUPABASE_SERVICE_ROLE_KEY and verify options
    if (token === 'dev-local-token') return true
    jwt.verify(token, process.env.DEVICE_PAIRING_SECRET || 'dev-secret')
    return true
  } catch (err) {
    return false
  }
}

app.get('/status', (_req: Request, res: Response) => {
  res.json({ status: 'ok', printers: printers.length })
})

app.get('/printers', (_req: Request, res: Response) => {
  res.json(printers)
})

app.post('/pair', (req: Request, res: Response) => {
  const { deviceId, pairingSecret } = req.body
  if (pairingSecret !== process.env.DEVICE_PAIRING_SECRET) {
    return res.status(401).json({ error: 'invalid secret' })
  }
  // store device mapping in real app
  res.json({ ok: true, deviceId })
})

app.post('/print', (req: Request, res: Response) => {
  const { jobId, signedToken, escposBase64 } = req.body
  if (!validateSignedToken(signedToken)) return res.status(401).json({ error: 'unauthorized' })
  queue.push({ jobId, escposBase64, status: 'queued', createdAt: new Date().toISOString() })
  // simulate immediate print
  setTimeout(() => {
    const job = queue.find(j => j.jobId === jobId)
    if (job) job.status = 'printed'
  }, 500)
  res.json({ jobId, status: 'queued' })
})

app.post('/test-print', (req: Request, res: Response) => {
  const { signedToken } = req.body
  if (!validateSignedToken(signedToken)) return res.status(401).json({ error: 'unauthorized' })
  res.json({ ok: true, message: 'test print sent (simulated)' })
})

app.listen(PORT, () => {
  console.log(`Print agent listening on http://127.0.0.1:${PORT}`)
})
