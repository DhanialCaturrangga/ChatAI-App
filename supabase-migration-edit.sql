-- ============================================
-- MIGRATION: Add message editing support
-- Run in: Supabase Dashboard > SQL Editor
-- ============================================

-- 1. Add edited_at column to track edits
alter table messages add column if not exists edited_at timestamptz;

-- 2. Allow users to update their own messages
create policy "Users can update own messages"
  on messages for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
