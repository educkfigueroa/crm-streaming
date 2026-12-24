-- ============================================
-- Registro de acciones confirmadas en el asistente IA
-- (qué se hizo, con qué datos y cómo estaba antes). Solo accesible desde el servidor.
-- ============================================

CREATE TABLE IF NOT EXISTS public.assistant_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tool TEXT NOT NULL,
  input JSONB NOT NULL,
  before JSONB,
  after JSONB,
  ok BOOLEAN NOT NULL DEFAULT TRUE,
  error TEXT
);

CREATE INDEX IF NOT EXISTS idx_assistant_actions_created_at
  ON public.assistant_actions (created_at DESC);

ALTER TABLE public.assistant_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.assistant_actions FROM anon, authenticated;
