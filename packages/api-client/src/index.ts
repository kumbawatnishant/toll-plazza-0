import { TollReceipt } from '@toll/types'

export async function sendPrintJob(printAgentUrl: string, payload: { jobId: string; signedToken: string; escposBase64: string; receipt: TollReceipt }) {
  const url = `${printAgentUrl.replace(/\/$/, '')}/print`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  })
  if (!res.ok) throw new Error(`print-agent error: ${res.status}`)
  return res.json()
}
