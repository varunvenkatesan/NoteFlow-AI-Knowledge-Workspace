-- ============================================
-- NoteFlow AI — Migration v2: History + Soft Delete
-- Run this in your Supabase SQL Editor
-- ============================================

-- 1. Add deleted_at column to sections (replaces is_deleted boolean)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sections' AND column_name = 'deleted_at'
  ) THEN
    ALTER TABLE public.sections ADD COLUMN deleted_at TIMESTAMPTZ DEFAULT NULL;
  END IF;
END
$$;

-- Migrate existing is_deleted = true rows to have a deleted_at timestamp
UPDATE public.sections SET deleted_at = now() WHERE is_deleted = true AND deleted_at IS NULL;

-- 2. History table for user activity tracking
CREATE TABLE IF NOT EXISTS public.history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  section_id UUID REFERENCES public.sections(id) ON DELETE SET NULL,
  action TEXT NOT NULL, -- 'created_section', 'opened_section', 'uploaded_document', 'deleted_section', 'restored_section', etc.
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. RLS for history
ALTER TABLE public.history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own history" ON public.history;
CREATE POLICY "Users can view own history" ON public.history
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own history" ON public.history;
CREATE POLICY "Users can insert own history" ON public.history
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own history" ON public.history;
CREATE POLICY "Users can delete own history" ON public.history
  FOR DELETE USING (auth.uid() = user_id);

-- 4. Index for fast history lookups
CREATE INDEX IF NOT EXISTS idx_history_user_id ON public.history(user_id);
CREATE INDEX IF NOT EXISTS idx_history_created_at ON public.history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sections_deleted_at ON public.sections(deleted_at);
CREATE INDEX IF NOT EXISTS idx_sections_user_id ON public.sections(user_id);
