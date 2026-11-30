create schema if not exists private;

-- PROFILES
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now()
);

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1), ''),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function private.handle_new_user();

-- FAMILIES
create type public.family_role as enum ('admin', 'member');

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.family_members (
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.family_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);
create index family_members_user_idx on public.family_members(user_id);

create table public.family_invites (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  role public.family_role not null default 'member',
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);
create index family_invites_family_idx on public.family_invites(family_id);

create or replace function private.is_family_member(fid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.family_members m where m.family_id = fid and m.user_id = (select auth.uid()));
$$;

create or replace function private.is_family_admin(fid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.family_members m where m.family_id = fid and m.user_id = (select auth.uid()) and m.role = 'admin');
$$;

create or replace function private.shares_family_with(uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.family_members a
    join public.family_members b on a.family_id = b.family_id
    where a.user_id = (select auth.uid()) and b.user_id = uid
  );
$$;

grant usage on schema private to authenticated;

create or replace function public.create_family(family_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare fid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into public.families (name, created_by) values (trim(family_name), auth.uid()) returning id into fid;
  insert into public.family_members (family_id, user_id, role) values (fid, auth.uid(), 'admin');
  return fid;
end $$;

create or replace function public.join_family(invite_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare inv public.family_invites;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into inv from public.family_invites
   where code = upper(trim(invite_code)) and expires_at > now();
  if not found then raise exception 'Code invalide ou expiré'; end if;
  insert into public.family_members (family_id, user_id, role)
  values (inv.family_id, auth.uid(), inv.role)
  on conflict (family_id, user_id) do nothing;
  return inv.family_id;
end $$;

revoke execute on function public.create_family(text) from anon, public;
revoke execute on function public.join_family(text) from anon, public;
grant execute on function public.create_family(text) to authenticated;
grant execute on function public.join_family(text) to authenticated;

create or replace function private.ensure_admin_remains()
returns trigger language plpgsql security definer set search_path = '' as $$
declare fid uuid := coalesce(old.family_id, new.family_id);
begin
  if (tg_op = 'DELETE' or new.role <> 'admin') and old.role = 'admin' then
    if exists (select 1 from public.families f where f.id = fid) and not exists (
      select 1 from public.family_members m
      where m.family_id = fid and m.role = 'admin' and m.user_id <> old.user_id
    ) then
      raise exception 'La famille doit garder au moins un admin';
    end if;
  end if;
  return coalesce(new, old);
end $$;

create trigger family_members_keep_admin
before update or delete on public.family_members
for each row execute function private.ensure_admin_remains();

-- MEAL ATTENDANCE
create type public.meal_slot as enum ('breakfast', 'lunch', 'dinner');
create type public.attendance_status as enum ('present', 'absent', 'maybe');

create table public.meal_attendance (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  meal_date date not null,
  meal public.meal_slot not null,
  status public.attendance_status not null,
  guests smallint not null default 0 check (guests between 0 and 30),
  note text check (char_length(note) <= 200),
  updated_at timestamptz not null default now(),
  unique (family_id, user_id, meal_date, meal)
);
create index meal_attendance_family_date_idx on public.meal_attendance(family_id, meal_date);
create index meal_attendance_user_idx on public.meal_attendance(user_id);

-- RLS
alter table public.profiles enable row level security;
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.family_invites enable row level security;
alter table public.meal_attendance enable row level security;

create policy "profiles: read self or family" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_family_with(id));
create policy "profiles: update self" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "families: members read" on public.families for select to authenticated
  using (private.is_family_member(id));
create policy "families: admins update" on public.families for update to authenticated
  using (private.is_family_admin(id)) with check (private.is_family_admin(id));
create policy "families: admins delete" on public.families for delete to authenticated
  using (private.is_family_admin(id));

create policy "members: read same family" on public.family_members for select to authenticated
  using (private.is_family_member(family_id));
create policy "members: admins change roles" on public.family_members for update to authenticated
  using (private.is_family_admin(family_id)) with check (private.is_family_admin(family_id));
create policy "members: admins remove or self leave" on public.family_members for delete to authenticated
  using (private.is_family_admin(family_id) or user_id = (select auth.uid()));

create policy "invites: admins read" on public.family_invites for select to authenticated
  using (private.is_family_admin(family_id));
create policy "invites: admins create" on public.family_invites for insert to authenticated
  with check (private.is_family_admin(family_id));
create policy "invites: admins delete" on public.family_invites for delete to authenticated
  using (private.is_family_admin(family_id));

create policy "meals: members read" on public.meal_attendance for select to authenticated
  using (private.is_family_member(family_id));
create policy "meals: self or admin insert" on public.meal_attendance for insert to authenticated
  with check (private.is_family_member(family_id) and (user_id = (select auth.uid()) or private.is_family_admin(family_id))
              and exists (select 1 from public.family_members m where m.family_id = meal_attendance.family_id and m.user_id = meal_attendance.user_id));
create policy "meals: self or admin update" on public.meal_attendance for update to authenticated
  using (user_id = (select auth.uid()) or private.is_family_admin(family_id))
  with check (user_id = (select auth.uid()) or private.is_family_admin(family_id));
create policy "meals: self or admin delete" on public.meal_attendance for delete to authenticated
  using (user_id = (select auth.uid()) or private.is_family_admin(family_id));

alter publication supabase_realtime add table public.meal_attendance;
