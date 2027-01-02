CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view their own roles" ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role FROM auth.users WHERE lower(email) = 'rwansamh615@gmail.com'
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.admin_kick_user(p_target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Owner only';
  END IF;
  PERFORM public.finish_seat(p_target_user_id, now());
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_total_seconds(p_target_user_id uuid, p_seconds bigint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF NOT public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Owner only';
  END IF;
  IF p_seconds IS NULL OR p_seconds < 0 OR p_seconds > 360000000 THEN
    RAISE EXCEPTION 'Invalid time';
  END IF;
  -- The running session restarts so the total shown is exactly what the owner set.
  UPDATE public.seats SET started_at = now() WHERE user_id = p_target_user_id;
  UPDATE public.profiles SET total_seconds = p_seconds WHERE id = p_target_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'No such student'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_profile(
  p_target_user_id uuid,
  p_display_name text,
  p_subject text,
  p_status_note text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_name text := left(btrim(coalesce(p_display_name, '')), 40);
  v_subject text := left(btrim(coalesce(p_subject, '')), 60);
BEGIN
  IF NOT public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Owner only';
  END IF;
  IF v_name = '' THEN RAISE EXCEPTION 'Name required'; END IF;
  UPDATE public.profiles
  SET display_name = v_name,
      subject = CASE WHEN v_subject = '' THEN subject ELSE v_subject END,
      status_note = left(btrim(coalesce(p_status_note, '')), 80)
  WHERE id = p_target_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'No such student'; END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_kick_user(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.admin_set_total_seconds(uuid, bigint) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.admin_update_profile(uuid, text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_kick_user(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_set_total_seconds(uuid, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_profile(uuid, text, text, text) TO authenticated, service_role;