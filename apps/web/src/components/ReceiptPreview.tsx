import React, { useState } from 'react'
import { TollReceipt } from '@toll/types'
import { buildHtmlPreview, buildEscPosBase64 } from '@toll/receipt-core'
import { sendPrintJob } from '@toll/api-client'
import { PRINT_AGENT_URL } from '@toll/config'

const demoReceipt: TollReceipt = {
  ticketNumber: '1000001',
  transactionCode: 'tx-demo-1',
  plazaName: 'Demo Plaza',
  boothCode: 'B-1',
  operatorName: 'Operator One',
  operatorCode: 'OP1',
  transactionTimeIso: new Date().toISOString(),
  vehicleNo: 'MH04EY6436',
  vehicleTypeLabel: 'CAR',
  journeyType: 'single',
  paymentModeLabel: 'Cash',
  tollAmount: 50,
  overloadFee: 0,
  totalFare: 50,
  footerLines: ['Thank you', 'Have a safe journey']
}

export default function ReceiptPreview() {
  const [status, setStatus] = useState<string | null>(null)

  const html = buildHtmlPreview(demoReceipt)
  const escpos = buildEscPosBase64(demoReceipt)

  async function handlePrint() {
    setStatus('sending')
    try {
      // For demo we use a dummy signed token; print-agent will verify with DEVICE_PAIRING_SECRET in prod
      const signedToken = 'dev-local-token'
      const res = await sendPrintJob(PRINT_AGENT_URL, {
        jobId: demoReceipt.transactionCode,
        signedToken,
        escposBase64: escpos,
        receipt: demoReceipt
      })
      setStatus('sent: ' + JSON.stringify(res))
    } catch (err: any) {
      setStatus('error: ' + (err.message || String(err)))
    }
  }

  return (
    <div>
      <h2>Receipt preview (demo)</h2>
      <div style={{ border: '1px solid #ddd', padding: 12, marginBottom: 12 }} dangerouslySetInnerHTML={{ __html: html }} />
      <div>
        <button onClick={handlePrint}>Send to print agent</button>
      </div>
      {status && <pre style={{ marginTop: 12 }}>{status}</pre>}
    </div>
  )
}
