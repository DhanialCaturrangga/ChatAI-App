-- ============================================
-- Supabase Real-Time Chat - Database Schema
-- Run this in Supabase Dashboard > SQL Editor
-- ============================================

-- ========== STEP 1: CREATE ALL TABLES ==========

-- 1. PROFILES TABLE (linked to auth.users)
create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique,
  full_name text,
  avatar_url text,
  updated_at timestamptz default now()
);

-- 2. ROOMS TABLE
create table if not exists rooms (
  id uuid primary key default gen_random_uuid(),
  name text,
  type text not null default 'direct' check (type in ('direct', 'group')),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz default now()
);

-- 3. ROOM_MEMBERS TABLE
create table if not exists room_members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references rooms on delete cascade not null,
  user_id uuid references auth.users on delete cascade not null,
  joined_at timestamptz default now(),
  unique (room_id, user_id)
);

-- 4. MESSAGES TABLE
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references rooms on delete cascade not null,
  user_id uuid references auth.users on delete cascade not null,
  content text not null,
  created_at timestamptz default now()
);

-- ========== STEP 2: ENABLE RLS ON ALL TABLES ==========

alter table profiles enable row level security;
alter table rooms enable row level security;
alter table room_members enable row level security;
alter table messages enable row level security;

-- ========== STEP 3: RLS POLICIES ==========

-- Profiles policies
create policy "Public profiles are viewable by everyone"
  on profiles for select
  to authenticated
  using (true);

create policy "Users can insert their own profile"
  on profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on profiles for update
  to authenticated
  using (auth.uid() = id);

-- Rooms policies
create policy "Users can view rooms they belong to"
  on rooms for select
  to authenticated
  using (
    id in (
      select room_id from room_members
      where user_id = (select auth.uid())
    )
  );

create policy "Anyone can browse group rooms"
  on rooms for select
  to authenticated
  using (type = 'group');

create policy "Authenticated users can create rooms"
  on rooms for insert
  to authenticated
  with check (auth.uid() = created_by);

-- Room members policies
-- IMPORTANT: Do NOT self-reference room_members in its own SELECT policy!
-- This would cause infinite recursion (error 42P17).
-- Instead, allow users to see their OWN memberships directly.
create policy "Users can view their own memberships"
  on room_members for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Allow users to also see other members of rooms they belong to
-- (uses a security_definer function to avoid recursion)
create or replace function public.get_my_room_ids()
returns setof uuid
language sql
security definer
set search_path = ''
as $$
  select room_id from public.room_members where user_id = auth.uid();
$$;

create policy "Users can view other members of their rooms"
  on room_members for select
  to authenticated
  using (room_id in (select public.get_my_room_ids()));

create policy "Users can join rooms"
  on room_members for insert
  to authenticated
  with check (auth.uid() = user_id);

-- Messages policies (also uses the helper function to avoid recursion)
create policy "Users can read room messages"
  on messages for select
  to authenticated
  using (room_id in (select public.get_my_room_ids()));

create policy "Users can insert messages in their rooms"
  on messages for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and room_id in (select public.get_my_room_ids())
  );

-- ========== STEP 4: TRIGGER AUTO-CREATE PROFILE ==========

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, username, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ========== STEP 5: ENABLE REALTIME ==========

alter publication supabase_realtime add table messages;
