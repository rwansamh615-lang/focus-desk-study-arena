/*
# Study Arena schema: profiles, seats (1,000 desks), sessions, status notes

1. Plain-English explanation
- Sets up the whole study-room backend: student profiles, up to 1,000 desks, and study
  session records that feed the leaderboard.
- Seat changes and study totals only happen through database functions so timers use the
  server clock and no student can edit their own total.
- Students can set a short optional status note ("status bubble") shown above their desk.

2. New tables
- `public.profiles`
  - `id` (uuid, primary key, references auth.users, cascade delete)
  - `display_name` (text, 1–40 chars)
  - `subject` (text, 1–60 chars, default 'Studying')
  - `avatar` (text, 'male' or 'female', default 'female')
  - `status_note` (text, up to 80 chars, default '' — empty means no bubble)
  - `total_seconds` (bigint, default 0 — study seconds, updated only by functions)
  - `created_at` (timestamptz)
- `public.seats`
  - `seat_number` (integer, primary key, 1–1,000)
  - `user_id` (uuid, unique, references profiles, cascade delete)
  - `started_at`, `last_seen_at` (timestamptz)
- `public.study_sessions`
  - `id` (uuid), `user_id`, `subject`, `started_at`, `ended_at`, `duration_seconds`

3. Functions
- `handle_new_user()` trigger: creates a profile from signup metadata.
- `finish_seat(p_user, p_end)`: logs the session, adds seconds to the total, frees the desk.
- `reap_stale_seats()`: closes sessions of students whose heartbeat stopped (60s).
- `take_seat(p_seat)`: verifies 1–1,000 range, reaps stale seats, finishes the caller's
  previous session, claims the desk.
- `leave_seat(p_ended_at)`: ends the caller's session.
- `seat_heartbeat()`: refreshes presence and returns the server time for clock sync.

4. Security
- RLS enabled on all three tables.
- profiles: signed-in students read everyone, update only their own row and only the
  display_name, subject, avatar and status_note columns.
- seats / study_sessions: signed-in students read seats (and only their own sessions);
  writes go exclusively through SECURITY DEFINER functions (no INSERT/UPDATE/DELETE grants).
- All seat/session/heartbeat functions revoked from anon, granted to authenticated.
- service_role keeps full access for server-side jobs.
- seats and profiles are added to the supabase_realtime publication.
*/

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 40),
  subject text NOT NULL DEFAULT 'Studying' CHECK (char_length(subject) BETWEEN 1 AND 60),
  avatar text NOT NULL DEFAULT 'female' CHECK (avatar IN ('male', 'female')),
  status_note text NOT NULL DEFAULT '' CHECK (char_length(status_note) <= 80),
  total_seconds bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX profiles_total_seconds_idx ON public.profiles (total_seconds DESC, id);
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (display_name, subject, avatar, status_note) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in students can view profiles" ON public.profiles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Students update their own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE TABLE public.seats (
  seat_number integer PRIMARY KEY CHECK (seat_number BETWEEN 1 AND 1000),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.seats TO authenticated;
GRANT ALL ON public.seats TO service_role;
ALTER TABLE public.seats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in students can view seats" ON public.seats
  FOR SELECT TO authenticated USING (true);

CREATE TABLE public.study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject text NOT NULL,
  started_at timestamptz NOT NULL,
  ended_at timestamptz NOT NULL,
  duration_seconds integer NOT NULL
);
CREATE INDEX study_sessions_user_idx ON public.study_sessions (user_id, started_at DESC);
GRANT SELECT ON public.study_sessions TO authenticated;
GRANT ALL ON public.study_sessions TO service_role;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students view their own sessions" ON public.study_sessions
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

-- Profile on signup
CREATE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_name text := left(btrim(coalesce(NEW.raw_user_meta_data ->> 'display_name', '')), 40);
  v_subject text := left(btrim(coalesce(NEW.raw_user_meta_data ->> 'subject', '')), 60);
  v_avatar text := NEW.raw_user_meta_data ->> 'avatar';
BEGIN
  IF v_name = '' THEN v_name := left(coalesce(nullif(split_part(coalesce(NEW.email, ''), '@', 1), ''), 'Student'), 40); END IF;
  IF v_subject = '' THEN v_subject := 'Studying'; END IF;
  IF v_avatar IS NULL OR v_avatar NOT IN ('male', 'female') THEN v_avatar := 'female'; END IF;
  INSERT INTO public.profiles (id, display_name, subject, avatar)
  VALUES (NEW.id, v_name, v_subject, v_avatar)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Ends a student's session: logs it, adds to their total, frees the desk.
CREATE FUNCTION public.finish_seat(p_user uuid, p_end timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_seat public.seats%ROWTYPE;
  v_end timestamptz;
  v_secs integer;
BEGIN
  DELETE FROM public.seats WHERE user_id = p_user RETURNING * INTO v_seat;
  IF NOT FOUND THEN RETURN; END IF;
  v_end := least(now(), greatest(v_seat.started_at, coalesce(p_end, now())));
  v_secs := floor(extract(epoch FROM (v_end - v_seat.started_at)))::integer;
  IF v_secs > 0 THEN
    INSERT INTO public.study_sessions (user_id, subject, started_at, ended_at, duration_seconds)
    SELECT p_user, p.subject, v_seat.started_at, v_end, v_secs FROM public.profiles p WHERE p.id = p_user;
    UPDATE public.profiles SET total_seconds = total_seconds + v_secs WHERE id = p_user;
  END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.finish_seat(uuid, timestamptz) FROM public, anon, authenticated;

CREATE FUNCTION public.reap_stale_seats() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r record;
BEGIN
  IF (select auth.uid()) IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  FOR r IN SELECT user_id, last_seen_at FROM public.seats WHERE last_seen_at < now() - interval '60 seconds' LOOP
    PERFORM public.finish_seat(r.user_id, r.last_seen_at);
  END LOOP;
END;
$$;

CREATE FUNCTION public.take_seat(p_seat integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_uid uuid := (select auth.uid());
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF p_seat IS NULL OR p_seat < 1 OR p_seat > 1000 THEN RAISE EXCEPTION 'No such desk'; END IF;
  PERFORM public.reap_stale_seats();
  PERFORM public.finish_seat(v_uid, now());
  BEGIN
    INSERT INTO public.seats (seat_number, user_id) VALUES (p_seat, v_uid);
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'That desk is already taken';
  END;
END;
$$;

CREATE FUNCTION public.leave_seat(p_ended_at timestamptz DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_uid uuid := (select auth.uid());
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  PERFORM public.finish_seat(v_uid, p_ended_at);
END;
$$;

CREATE FUNCTION public.seat_heartbeat() RETURNS timestamptz
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.seats SET last_seen_at = now() WHERE user_id = (select auth.uid());
  RETURN now();
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reap_stale_seats(), public.take_seat(integer), public.leave_seat(timestamptz), public.seat_heartbeat() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.reap_stale_seats(), public.take_seat(integer), public.leave_seat(timestamptz), public.seat_heartbeat() TO authenticated, service_role;

ALTER PUBLICATION supabase_realtime ADD TABLE public.seats;
ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
