-- ============================================
-- MIGRATION FIX: Run this if you already ran the old schema
-- This fixes the infinite recursion in room_members policy
-- Run in: Supabase Dashboard > SQL Editor
-- ============================================

-- 1. Drop old broken policies
drop policy if exists "Users can view room members for their rooms" on room_members;
drop policy if exists "Users can view their own memberships" on room_members;
drop policy if exists "Users can view other members of their rooms" on room_members;
drop policy if exists "Users can read room messages" on messages;
drop policy if exists "Users can insert messages in their rooms" on messages;
drop policy if exists "Anyone can browse group rooms" on rooms;

-- 2. Create helper function to avoid infinite recursion
create or replace function public.get_my_room_ids()
returns setof uuid
language sql
security definer
set search_path = ''
as $$
  select room_id from public.room_members where user_id = auth.uid();
$$;

-- 3. Create fixed policies for room_members
create policy "Users can view their own memberships"
  on room_members for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can view other members of their rooms"
  on room_members for select
  to authenticated
  using (room_id in (select public.get_my_room_ids()));

-- 4. Create fixed policies for messages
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

-- 5. Add browse policy for rooms (if not exists)
create policy "Anyone can browse group rooms"
  on rooms for select
  to authenticated
  using (type = 'group');
