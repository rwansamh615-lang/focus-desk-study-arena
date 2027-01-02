CREATE TABLE public.board_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX board_notes_created_at_idx ON public.board_notes (created_at DESC);
CREATE INDEX board_notes_user_id_idx ON public.board_notes (user_id);

GRANT SELECT, INSERT, DELETE ON public.board_notes TO authenticated;
GRANT ALL ON public.board_notes TO service_role;

ALTER TABLE public.board_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in students can read board notes" ON public.board_notes
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Students add their own board notes" ON public.board_notes
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Students delete their own notes, the owner any note" ON public.board_notes
  FOR DELETE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  );

ALTER PUBLICATION supabase_realtime ADD TABLE public.board_notes;