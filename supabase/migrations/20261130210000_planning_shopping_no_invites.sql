-- Invitations par code retirées : un admin ajoute un compte existant par son email.
-- (L'ancienne table family_invites et join_family restent en base mais ne sont plus utilisées.)
revoke execute on function public.join_family(text) from authenticated;

create or replace function public.add_family_member(fid uuid, member_email text, member_role public.family_role default 'member')
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid;
begin
  if not private.is_family_admin(fid) then raise exception 'Réservé aux admins'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(member_email));
  if uid is null then raise exception 'Aucun compte avec cet email'; end if;
  insert into public.family_members (family_id, user_id, role) values (fid, uid, member_role)
  on conflict (family_id, user_id) do nothing;
  return uid;
end $$;
revoke execute on function public.add_family_member(uuid, text, public.family_role) from anon, public;
grant execute on function public.add_family_member(uuid, text, public.family_role) to authenticated;

-- PLANNING
create table public.family_events (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  event_date date not null,
  start_time time,
  end_time time,
  location text check (char_length(location) <= 120),
  notes text check (char_length(notes) <= 500),
  participants uuid[] not null default '{}',
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index family_events_family_date_idx on public.family_events(family_id, event_date);
create index family_events_created_by_idx on public.family_events(created_by);

alter table public.family_events enable row level security;
create policy "events: members read" on public.family_events for select to authenticated
  using (private.is_family_member(family_id));
create policy "events: members create" on public.family_events for insert to authenticated
  with check (private.is_family_member(family_id) and created_by = (select auth.uid()));
create policy "events: author or admin update" on public.family_events for update to authenticated
  using (created_by = (select auth.uid()) or private.is_family_admin(family_id))
  with check (private.is_family_member(family_id));
create policy "events: author or admin delete" on public.family_events for delete to authenticated
  using (created_by = (select auth.uid()) or private.is_family_admin(family_id));

-- LISTE DE COURSES
create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  quantity text check (char_length(quantity) <= 40),
  category text not null default 'Autre',
  checked boolean not null default false,
  added_by uuid references auth.users(id) on delete set null default auth.uid(),
  checked_at timestamptz,
  created_at timestamptz not null default now()
);
create index shopping_items_family_idx on public.shopping_items(family_id, checked);
create index shopping_items_added_by_idx on public.shopping_items(added_by);

alter table public.shopping_items enable row level security;
create policy "shopping: members read" on public.shopping_items for select to authenticated
  using (private.is_family_member(family_id));
create policy "shopping: members create" on public.shopping_items for insert to authenticated
  with check (private.is_family_member(family_id));
create policy "shopping: members update" on public.shopping_items for update to authenticated
  using (private.is_family_member(family_id)) with check (private.is_family_member(family_id));
create policy "shopping: members delete" on public.shopping_items for delete to authenticated
  using (private.is_family_member(family_id));

alter publication supabase_realtime add table public.shopping_items, public.family_events;
