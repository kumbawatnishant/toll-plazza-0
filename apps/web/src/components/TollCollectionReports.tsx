import React, { useState } from 'react';

export function TollCollectionReports() {
  const [filters, setFilters] = useState({
    report_type: 'daily',
    date_from: '',
    date_to: '',
    payment_mode_filter: 'All',
    lane_filter: 'All'
  });
  const [reportData, setReportData] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const fetchReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const queryParams = new URLSearchParams(filters).toString();
      const response = await fetch(`/api/toll-reports?${queryParams}`);
      const result = await response.json();
      
      if (result.success) {
        setReportData(result.data);
      } else {
        alert(`Error fetching reports: ${result.error || result.message}`);
      }
    } catch (error) {
      alert('Failed to connect to the server.');
    } finally {
      setLoading(false);
    }
  };

  const totalAmount = reportData?.reduce((sum, row) => sum + parseFloat(row.toll_amount), 0) || 0;

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial, sans-serif' }}>
      <h2 style={{ color: '#333' }}>Toll Collection Reports</h2>
      
      <form onSubmit={fetchReport} style={{ backgroundColor: '#fff', padding: '20px', borderRadius: '5px', boxShadow: '0 2px 10px rgba(0,0,0,0.1)', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Report Type:</label>
            <select name="report_type" value={filters.report_type} onChange={handleChange} required style={{ padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }}>
              <option value="daily">Daily</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>From Date:</label>
            <input type="date" name="date_from" value={filters.date_from} onChange={handleChange} required style={{ padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }} />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>To Date:</label>
            <input type="date" name="date_to" value={filters.date_to} onChange={handleChange} required style={{ padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }} />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Payment Mode:</label>
            <select name="payment_mode_filter" value={filters.payment_mode_filter} onChange={handleChange} required style={{ padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }}>
              <option value="All">All</option>
              <option value="Cash">Cash</option>
              <option value="Online">Online</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Booth/Lane:</label>
            <select name="lane_filter" value={filters.lane_filter} onChange={handleChange} required style={{ padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }}>
              <option value="All">All Lanes</option>
              <option value="LANE-9">Lane-9</option>
              <option value="LANE-10">Lane-10</option>
              <option value="SWS/000SWS">SWS/000SWS</option>
              <option value="SWN/000SWN">SWN/000SWN</option>
            </select>
          </div>
          <button type="submit" disabled={loading} style={{ backgroundColor: '#007bff', color: 'white', padding: '9px 15px', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
            {loading ? 'Loading...' : 'Generate Report'}
          </button>
        </div>
      </form>

      {reportData && (
        reportData.length > 0 ? (
          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '20px', backgroundColor: '#fff', boxShadow: '0 2px 10px rgba(0,0,0,0.1)' }}>
            <thead>
              <tr style={{ backgroundColor: '#f2f2f2' }}>
                <th style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'left' }}>S.No.</th>
                <th style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'left' }}>Date & Time</th>
                <th style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'left' }}>Vehicle No</th>
                <th style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'left' }}>Booth No</th>
                <th style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'left' }}>Toll Amount</th>
                <th style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'left' }}>Payment Mode</th>
              </tr>
            </thead>
            <tbody>
              {reportData.map((row, index) => (
                <tr key={index}>
                  <td style={{ border: '1px solid #ddd', padding: '8px' }}>{index + 1}</td>
                  <td style={{ border: '1px solid #ddd', padding: '8px' }}>{new Date(row.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
                  <td style={{ border: '1px solid #ddd', padding: '8px' }}>{row.vehicle_no}</td>
                  <td style={{ border: '1px solid #ddd', padding: '8px' }}>{row.booth_no}</td>
                  <td style={{ border: '1px solid #ddd', padding: '8px' }}>{parseFloat(row.toll_amount).toFixed(2)}</td>
                  <td style={{ border: '1px solid #ddd', padding: '8px' }}>{row.payment_mode}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ backgroundColor: '#f2f2f2' }}>
                <td colSpan={4} style={{ border: '1px solid #ddd', padding: '8px', textAlign: 'right' }}><strong>Total:</strong></td>
                <td style={{ border: '1px solid #ddd', padding: '8px' }}><strong>{totalAmount.toFixed(2)}</strong></td>
                <td style={{ border: '1px solid #ddd', padding: '8px' }}></td>
              </tr>
            </tfoot>
          </table>
        ) : (
          <p>No data found for the selected filters.</p>
        )
      )}
    </div>
  );
}