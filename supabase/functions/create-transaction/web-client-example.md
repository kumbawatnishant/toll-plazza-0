Web client example — calling create-transaction function

This example shows how a web client would call the deployed Supabase Edge Function to create a transaction and then send the returned short-lived print token to the local print agent.

1) Call the Edge Function to create a transaction

```js
const resp = await fetch('https://<project>.functions.supabase.co/create-transaction', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    receipt: {
      ticketNumber: '1000001',
      plazaName: 'Demo Plaza',
      vehicleNo: 'MH04EY6436',
      totalFare: 50
    }
  })
})
const { transaction, printToken } = await resp.json()

// 2) Send the print job to the local print agent
const printAgentUrl = 'http://127.0.0.1:17890'
const escposBase64 = '...' // generate via receipt-core
await fetch(`${printAgentUrl}/print`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    jobId: transaction.transactionCode,
    signedToken: printToken,
    escposBase64,
    receipt: transaction.receipt_json
  })
})

```

Notes:
- `printToken` is a short-lived token signed by the server; the print agent should verify it with the same `PRINT_JWT_SECRET`.
- Make sure the print agent is accessible from the browser environment (the browser will call the agent indirectly via localhost if this script runs on the booth machine).
