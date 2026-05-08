-- 002_policies.sql
-- Row Level Security policies for devices, printers, roles, and audit tables

/* NOTE
   These example policies are a starting point. They assume the presence of
   a `public.roles` and `public.user_roles` table (created in 001_init.sql).
   The checks below use subselects to verify whether the current authenticated
   user has the 'admin' or 'operator' role. Adapt these for your JWT claims or
   booth-assignment tables in production for stricter enforcement.
*/

-- Helper: allow authenticated reads by default for simple metadata
alter table public.plazas enable row level security;
create policy if not exists "authenticated can read plazas" on public.plazas
  for select
  to authenticated
  using (true);

-- Devices: only admins may update or delete; authenticated users can insert their device pairing requests
alter table public.devices enable row level security;
create policy if not exists "authenticated insert devices" on public.devices
  for insert
  to authenticated
  with check (device_code is not null);

create policy if not exists "admins manage devices" on public.devices
  for all
  to authenticated
  using (
    exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = auth.uid() and r.name = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.user_roles ur
      join public.roles r on r.id = ur.role_id
      where ur.user_id = auth.uid() and r.name = 'admin'
    )
  );

-- Printers: restricted to admins (create/update/delete); devices that own printers can read
alter table public.printers enable row level security;
create policy if not exists "device owner read printers" on public.printers
  for select
  to authenticated
  using (
    -- Admins can read any
    exists (
      select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
      where ur.user_id = auth.uid() and r.name = 'admin'
    )
    or device_id in (
      select d.id from public.devices d where d.paired = true and d.device_code = current_setting('jwt.claims.device_code', true)
    )
  );

create policy if not exists "admins manage printers" on public.printers
  for all
  to authenticated
  using (
    exists (
      select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
      where ur.user_id = auth.uid() and r.name = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
      where ur.user_id = auth.uid() and r.name = 'admin'
    )
  );

-- Roles: only admin can change roles; authenticated may read
alter table public.roles enable row level security;
create policy if not exists "authenticated read roles" on public.roles
  for select
  to authenticated
  using (true);

create policy if not exists "admins manage roles" on public.roles
  for all
  to authenticated
  using (
    exists (
      select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
      where ur.user_id = auth.uid() and r.name = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
      where ur.user_id = auth.uid() and r.name = 'admin'
    )
  );

-- Reprint and void logs: operators may write logs (for their actions), admins can view and manage
alter table public.reprint_logs enable row level security;
create policy if not exists "operators insert reprint" on public.reprint_logs
  for insert
  to authenticated
  with check (actor_user_id = auth.uid());

create policy if not exists "admins read reprint" on public.reprint_logs
  for select
  to authenticated
  using (
    exists (select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id where ur.user_id = auth.uid() and r.name = 'admin')
  );

alter table public.void_logs enable row level security;
create policy if not exists "operators insert void" on public.void_logs
  for insert
  to authenticated
  with check (actor_user_id = auth.uid());

create policy if not exists "admins read void" on public.void_logs
  for select
  to authenticated
  using (
    exists (select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id where ur.user_id = auth.uid() and r.name = 'admin')
  );

-- Example: narrow transactions read so operators only see their transactions (admins can see all)
alter table public.transactions enable row level security;
create policy if not exists "operators can read own transactions" on public.transactions
  for select
  to authenticated
  using (
    operator_user_id = auth.uid()
    or exists (select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id where ur.user_id = auth.uid() and r.name = 'admin')
  );

create policy if not exists "operators can insert own booth transactions" on public.transactions
  for insert
  to authenticated
  with check (operator_user_id = auth.uid());

-- Note: production policies should validate booth assignments (join against booth_assignment table) instead of relying solely on operator_user_id
