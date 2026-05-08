Usage

This scaffold demonstrates the server-side transaction creation flow and how to return a short-lived print JWT.

To adapt for Supabase Edge Functions:
- Use the Supabase Functions TypeScript runtime (Deno-based). Replace `jsonwebtoken` with a compatible signing lib or Deno std JWT utilities.
- Use the Supabase client with the service role key stored in `SUPABASE_SERVICE_ROLE_KEY` to insert the transaction into Postgres.
- Return the transaction and a signed print token (short expiry) to the client, which then sends the token to the print agent.
