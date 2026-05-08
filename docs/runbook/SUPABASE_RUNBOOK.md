# Supabase Runbook — Local migrations & function deploy

This runbook explains how to run the SQL migrations locally using the Supabase CLI and how to deploy the example Edge Function scaffold in `supabase/functions/create-transaction`.

Prerequisites

- Install the Supabase CLI: https://supabase.com/docs/guides/cli
- Have Docker installed if you plan to run Supabase locally with `supabase start`.
- Set the following environment variables (for local testing):
  - SUPABASE_URL (for remote operations)
  - SUPABASE_SERVICE_ROLE_KEY (service role key for server-side inserts)
  - PRINT_JWT_SECRET (secret for signing print tokens)

Local development: using `supabase start`

1. Start the local Supabase stack (Postgres + other services):

```bash
supabase start
```

2. Apply migrations from `supabase/migrations`:

```bash
supabase db reset --env-file .env.local
supabase db push --no-apply --file supabase/migrations/001_init.sql
supabase db push --no-apply --file supabase/migrations/002_policies.sql
```

Note: `supabase db push` behavior changes between CLI versions. You can also use `psql` against the local Postgres to run the SQL files directly:

```bash
psql $SUPABASE_DB_URL -f supabase/migrations/001_init.sql
psql $SUPABASE_DB_URL -f supabase/migrations/002_policies.sql
```

3. (Optional) Seed additional data using SQL or psql if needed.

Running the Edge Function locally (development)

Supabase Functions run on a Deno runtime in production. For local testing you can:

- Use `supabase functions serve` (if supported by your CLI version); see `supabase functions --help`.
- Or run the scaffolded handler using Deno locally (adapt `index.ts` to pure Deno APIs):

```bash
# Example using deno (if you've adapted the function to Deno runtime):
deno run --allow-env --allow-net supabase/functions/create-transaction/index.ts
```

Deploying the Edge Function to Supabase

1. Login to Supabase using the CLI:

```bash
supabase login
```

2. Deploy the function (from the repo root):

```bash
supabase functions deploy create-transaction --project-ref your-project-ref --env-file .env.production
```

3. After deployment you can call the function via the Supabase Functions endpoint. The function should insert a transaction using the service role key and return a short-lived print token. Use the token to call your print agent.

Function environment variables

- PRINT_JWT_SECRET — secret used by the Edge Function to sign print tokens.
- SUPABASE_SERVICE_ROLE_KEY — service role key for DB inserts (use only on server side).

Example deploy note for Deno-based functions

If your Edge Function uses Deno std or remote URL imports (as in this scaffold), ensure the Supabase Functions runtime supports it or bundle the function. Use the CLI deploy command shown above; if the runtime does not allow remote imports, adapt the function to bundle dependencies before deploying.

Security notes

- Keep `SUPABASE_SERVICE_ROLE_KEY` and `PRINT_JWT_SECRET` secret. Do not commit them to source control.
- Use short-lived signed tokens for print jobs (5 minutes or less).
- Lock down RLS policies and add additional checks (booth assignments) before production use.

Troubleshooting

- If `supabase db push` fails, check your CLI version; running raw SQL via `psql` against the Postgres DB is a reliable fallback.
- If functions fail on deploy, ensure the function runtime and imports match Supabase's expected runtime (Deno) or use the recommended bundler.
