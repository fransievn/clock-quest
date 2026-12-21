-- =====================================================================================
-- Clock Quest: database set-up for parent accounts (Supabase)
-- =====================================================================================
-- HOW TO USE: open your Supabase project > SQL Editor > New query, paste this WHOLE file, press Run.
-- It is safe to run twice. Nothing here can be seen by anyone who is not signed in, and a signed-in
-- parent can only ever see and change their OWN children's rows (that is what "row level security" does).
-- =====================================================================================

-- 1. The table: one row per child. "progress" holds that child's stars, stickers, medals, bests and so on.
create table if not exists public.children (
  id         uuid primary key,                                                        -- made by the app
  parent     uuid not null default auth.uid() references auth.users (id) on delete cascade,  -- the parent's account
  name       text not null check (char_length(name) <= 24),
  avatar     text not null default 'owl',
  progress   jsonb not null default '{}'::jsonb check (pg_column_size(progress) < 200000),  -- about 200 KB at most
  deleted    boolean not null default false,                                           -- "removed on every device" marker
  updated_at timestamptz not null default now()
);
create index if not exists children_parent_idx on public.children (parent);

-- 2. Rules that run automatically whenever a row is written.
create or replace function public.children_guard() returns trigger
language plpgsql set search_path = '' as $$
declare live_count int; all_count int;
begin
  new.updated_at := now();                                  -- the server decides the time, not the phone
  if tg_op = 'UPDATE' then
    new.parent := old.parent;                               -- a row can never be handed to another parent
  else
    select count(*) filter (where not deleted), count(*) into live_count, all_count
      from public.children where parent = new.parent;
    if not new.deleted and live_count >= 12 then
      raise exception 'Too many children on this account (limit 12)';
    end if;
    if all_count >= 50 then
      raise exception 'Too many rows on this account';       -- stops removed-child markers piling up forever
    end if;
  end if;
  return new;
end $$;

drop trigger if exists children_guard on public.children;
create trigger children_guard before insert or update on public.children
  for each row execute function public.children_guard();

-- 3. Row level security: switched on, and only signed-in parents get any access, only to their own rows.
alter table public.children enable row level security;

drop policy if exists children_select on public.children;
drop policy if exists children_insert on public.children;
drop policy if exists children_update on public.children;
drop policy if exists children_delete on public.children;
create policy children_select on public.children for select to authenticated using (parent = auth.uid());
create policy children_insert on public.children for insert to authenticated with check (parent = auth.uid());
create policy children_update on public.children for update to authenticated using (parent = auth.uid()) with check (parent = auth.uid());
create policy children_delete on public.children for delete to authenticated using (parent = auth.uid());

revoke all on public.children from anon;                    -- visitors who are not signed in get nothing at all
grant select, insert, update, delete on public.children to authenticated;

-- 4. "Delete my account": removes the signed-in parent's login, and (because of "on delete cascade" above)
--    every child row with it. It can only ever delete the person who calls it.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
