import React, { useState } from 'react';

export function TollCollectionForm() {
  const [formData, setFormData] = useState({
    booth_no: 'LANE-9',
    vehicle_type: 'CAR/JEEP',
    vehicle_no: 'MH04EY6436',
    toll_amount: 130.00,
    payment_mode: 'Cash',
    standard_weight: 0,
    actual_weight: 0,
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePrintPreview = () => {
    const paymentModePrint = formData.payment_mode === 'Online' ? 'FASTag 2x' : 'CASH';
    const totalFare = formData.toll_amount;
    
    // Get exact IST time formatted for the receipt display
    const receiptTime = new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hour12: false
    }).replace(/\//g, '-');

    const receiptContent = `
      <html>
      <head>
          <title>Print Preview</title>
          <style>
              body { font-family: Arial, sans-serif; font-size: 12px; margin: 0; padding: 0; text-align: center; }
              .header-text { font-size: 16px; margin: 5px 0; font-weight: normal; }
              p { margin: 2px 0; }
              .flex { display: flex; justify-content: space-between; padding: 1px; }
              .container { width: 90%; margin: 0 auto; text-align: left; }
              .footer { text-align: center; margin-top: 10px; }
          </style>
      </head>
      <body>
          <p class="header-text">National Highways Authority of India</p>
          <p class="header-text">MANDAVA TOLL PLAZA</p>
          <div class="container">
              <div class="flex"><span>User Code</span><span>b003</span></div>
              <div class="flex"><span>Tran Id</span><span>t0320250701095430633</span></div>
              <div class="flex"><span>Booth</span><span>${formData.booth_no}</span> </div>
              <div class="flex"><p>Vehicle Type:</p><span> ${formData.vehicle_type}</span></div>
              <div class="flex"><span>Journey Type:</span><span>FASTag 2x</span></div>
              <div class="flex"><span>Payment Mode:</span><span>${paymentModePrint}</span></div>
              <div class="flex"><span>Toll Fare</span><span> ${Number(formData.toll_amount).toFixed(2)} (Rs)</span></div>
              <div class="flex"><span>Total Fare</span><span> ${Number(totalFare).toFixed(2)} (Rs)</span></div>
              <div class="flex"><span>Veh. Reg No.</span><span> ${formData.vehicle_no}</span></div>
              <div class="flex"><span>Tran Date Time</span><span> ${receiptTime}</span></div>
              <p>Only for Overloaded Vehicle</p>
              <div class="flex"><span>Standard Wt. of Vehicle:</span><span>${formData.standard_weight} kg</span></div>
              <div class="flex"><span>Actual Wt of Vehicle</span><span>${formData.actual_weight} kg</span></div>
              <div class="footer">
                  <p>WISH YOU SAFE & HAPPY JOURNEY</p>
                  <p>Toll Free No - 8130006440</p>
                  <p>Helpline No. - 1033</p>
              </div>
          </div>
      </body>
      </html>
    `;

    const printWindow = window.open('', 'Print Preview', 'width=600,height=400');
    if (printWindow) {
      printWindow.document.write(receiptContent);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/toll-collection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (response.ok) {
        handlePrintPreview();
      } else {
        const errorText = await response.text();
        let errorMessage = 'Could not reach backend API on port 3001. Is it running?';
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.error || errorData.message || 'Unknown error';
        } catch {
          errorMessage = errorText.substring(0, 150) + '...'; // Show snippet of HTML if proxy fails
        }
        alert(`Error saving data to database:\n${errorMessage}`);
      }
    } catch (error) {
      alert('Error saving data');
    }
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial, sans-serif' }}>
      <h2 style={{ color: '#333', textAlign: 'center' }}>Toll Collection</h2>
      <form 
        onSubmit={handleSubmit}
        style={{ backgroundColor: '#fff', padding: '20px', borderRadius: '5px', boxShadow: '0 2px 10px rgba(0,0,0,0.1)', maxWidth: '400px', margin: 'auto' }}
      >
        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Booth/Lane Number:</label>
        <select name="booth_no" value={formData.booth_no} onChange={handleChange} required style={{ width: '100%', padding: '10px', marginBottom: '15px', border: '1px solid #ccc', borderRadius: '4px' }}>
          <option value="LANE-9">Lane-9</option>
          <option value="LANE-10">Lane-10</option>
          <option value="SWS/000SWS">SWS/000SWS</option>
          <option value="SWN/000SWN">SWN/000SWN</option>
        </select>
        
        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Vehicle Type:</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '15px' }}>
          {[
            { name: 'CAR/JEEP', img: '/uploads/Business2024091915934.jpg' },
            { name: 'TRUCK/BUS', img: '/uploads/Business2024091910804.jpg' },
            { name: '4-6 AXEL', img: '/uploads/Business2024091949295.jpg' },
            { name: 'LCV', img: '/uploads/Logo2025011966141.jpg' },
            { name: '3 AXEL Truck/Bus', img: '/uploads/3-axel-truck.jpg' },
            { name: '7 AXEL', img: '/uploads/7-axel.jpg' }
          ].map(type => (
            <label key={type.name} style={{ cursor: 'pointer', textAlign: 'center' }}>
              <input type="radio" name="vehicle_type" value={type.name} checked={formData.vehicle_type === type.name} onChange={handleChange} style={{ display: 'none' }} required />
              <div style={{ border: formData.vehicle_type === type.name ? '2px solid #28a745' : '2px solid transparent', padding: '2px', transition: 'border-color 0.3s' }}>
                <img src={type.img} alt={type.name} style={{ width: '60px', height: 'auto', display: 'block', margin: '0 auto' }} onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.nextElementSibling!.setAttribute('style', 'display: flex; width: 60px; height: 40px; background-color: #ddd; color: #555; align-items: center; justify-content: center; font-size: 9px; font-weight: bold; text-align: center;'); }} />
                <div style={{ display: 'none' }}>{type.name}</div>
              </div>
            </label>
          ))}
        </div>

        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Vehicle Number:</label>
        <input type="text" name="vehicle_no" value={formData.vehicle_no} onChange={handleChange} required style={{ width: '100%', padding: '10px', marginBottom: '15px', border: '1px solid #ccc', borderRadius: '4px' }} />

        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Toll Amount:</label>
        <input type="number" step="0.01" name="toll_amount" value={formData.toll_amount} onChange={handleChange} required min="0" style={{ width: '100%', padding: '10px', marginBottom: '15px', border: '1px solid #ccc', borderRadius: '4px' }} />

        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Payment Mode:</label>
        <select name="payment_mode" value={formData.payment_mode} onChange={handleChange} required style={{ width: '100%', padding: '10px', marginBottom: '15px', border: '1px solid #ccc', borderRadius: '4px' }}>
          <option value="Cash">Cash</option>
          <option value="Online">Online</option>
        </select>

        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Standard Wt. of Vehicle (kg):</label>
        <input type="number" step="0.01" name="standard_weight" value={formData.standard_weight} onChange={handleChange} required min="0" style={{ width: '100%', padding: '10px', marginBottom: '15px', border: '1px solid #ccc', borderRadius: '4px' }} />

        <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Actual Wt of Vehicle (kg):</label>
        <input type="number" step="0.01" name="actual_weight" value={formData.actual_weight} onChange={handleChange} required min="0" style={{ width: '100%', padding: '10px', marginBottom: '15px', border: '1px solid #ccc', borderRadius: '4px' }} />

        <button type="submit" style={{ backgroundColor: '#28a745', color: 'white', padding: '10px', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '16px', width: '100%' }}>
          Print Receipt
        </button>
      </form>
    </div>
  );
}