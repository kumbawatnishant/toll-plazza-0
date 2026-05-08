Create Transaction Edge Function

This function demonstrates a server-side transaction creation endpoint that:
- inserts a transaction row using a service role key
- returns the created transaction and a short-lived signed print JWT for local print agent usage (demo)

Environment
- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY
- PRINT_JWT_SECRET (secret to sign short-lived print tokens)
