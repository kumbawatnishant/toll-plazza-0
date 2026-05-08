import { describe, it, expect } from 'vitest'
import { buildHtmlPreview, buildEscPosBase64 } from './index'

const sample = {
  ticketNumber: '12345',
  transactionCode: 'tx-1',
  plazaName: 'Demo',
  boothCode: 'B1',
  operatorName: 'Op',
  operatorCode: 'OP1',
  transactionTimeIso: new Date().toISOString(),
  vehicleNo: 'MH04ABC',
  vehicleTypeLabel: 'CAR',
  journeyType: 'single',
  paymentModeLabel: 'Cash',
  tollAmount: 100,
  overloadFee: 0,
  totalFare: 100,
  footerLines: ['Thank you']
}

describe('receipt-core', () => {
  it('builds html preview', () => {
    const html = buildHtmlPreview(sample as any)
    expect(html).toContain('Demo')
    expect(html).toContain('Ticket: 12345')
  })

  it('builds escpos base64', () => {
    const b64 = buildEscPosBase64(sample as any)
    const buf = Buffer.from(b64, 'base64')
    const txt = buf.toString('utf8')
    expect(txt).toContain('Ticket: 12345')
  })
})
