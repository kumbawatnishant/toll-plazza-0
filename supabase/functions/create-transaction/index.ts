// Deno-based Supabase Edge Function
import { serve } from "https://deno.land/std@0.203.0/http/server.ts"
import { create, getNumericDate } from "https://deno.land/x/djwt@v2.8/mod.ts"

serve(async (req: Request) => {
  try {
    const body = await req.json()

    // In production: validate input and insert using SUPABASE_SERVICE_ROLE_KEY
    const transaction = {
      id: crypto.randomUUID(),
      ticketNumber: 1000001,
      transactionCode: 'tx-' + Math.floor(Math.random() * 1e9),
      created_at: new Date().toISOString(),
      receipt_json: body.receipt || {}
    }

    const secret = Deno.env.get('PRINT_JWT_SECRET') || 'dev-print-secret'
    const key = new TextEncoder().encode(secret)
    // create a short-lived JWT (5 minutes)
    const payload = { jobId: transaction.transactionCode, exp: getNumericDate(60 * 5) }
    const jwt = await create({ alg: 'HS256', typ: 'JWT' }, payload, key)

    return new Response(JSON.stringify({ transaction, printToken: jwt }), {
      status: 200,
      headers: { 'content-type': 'application/json' }
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 })
  }
})
