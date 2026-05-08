import { TollReceipt } from '@toll/types'

export function buildHtmlPreview(receipt: TollReceipt): string {
  const lines = []
  lines.push(`<h2>${receipt.plazaName} — ${receipt.boothCode}</h2>`)
  lines.push(`<div>Ticket: ${receipt.ticketNumber}</div>`)
  lines.push(`<div>Vehicle: ${receipt.vehicleNo} (${receipt.vehicleTypeLabel})</div>`)
  lines.push(`<div>Amount: ${receipt.totalFare.toFixed(2)}</div>`)
  lines.push(`<hr/>`)
  receipt.footerLines.forEach(l => lines.push(`<div>${l}</div>`))
  return lines.join('\n')
}

export function buildEscPosBase64(receipt: TollReceipt): string {
  // Placeholder: in reality you'd convert to ESC/POS bytes using an encoder
  const text = `TOLL RECEIPT\nTicket: ${receipt.ticketNumber}\nVehicle: ${receipt.vehicleNo}\nAmount: ${receipt.totalFare.toFixed(2)}\n` + receipt.footerLines.join('\n')
  // Use Buffer in Node, and a browser-safe approach (btoa) in the browser.
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(text, 'utf8').toString('base64')
  }

  // browser: handle Unicode safely
  const utf8 = encodeURIComponent(text).replace(/%([0-9A-F]{2})/g, (_match, p1) => {
    return String.fromCharCode(parseInt(p1, 16))
  })
  return btoa(utf8)
}
