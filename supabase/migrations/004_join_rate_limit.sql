-- Tracks join attempts per user for rate limiting in the join-group Edge Function.
-- The Edge Function (service role) inserts rows; clients have no direct access.
CREATE TABLE IF NOT EXISTS public.join_attempts (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  attempted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS join_attempts_user_window_idx
  ON public.join_attempts (user_id, attempted_at DESC);

ALTER TABLE public.join_attempts ENABLE ROW LEVEL SECURITY;
-- No client policies — only the service-role Edge Function writes here.
