<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The room lives at `/room` under `src/routes/_authenticated/`; `/` is the public landing page and `/auth` the sign-in page. Why: one gated subtree, no duplicate `/`.
- Seats, session logging and study totals change only through the database functions `take_seat`, `leave_seat`, `seat_heartbeat` and `reap_stale_seats`; the browser never writes `seats`, `study_sessions` or `profiles.total_seconds` directly. Why: timers use the server clock and totals cannot be edited by a student.
- Study rules (timer format, leaderboard ranking, focus-lock grace period) are pure functions in `src/lib/study.ts` and `src/lib/focus-lock.ts`, tested in `src/test/study-rules.test.ts`. Why: the rules stay checkable without a browser.
- Sounds are synthesised with Web Audio in `src/lib/sounds.ts`; no audio files. Why: nothing to download, and the alarm is scheduled ahead so it plays in a hidden tab.
- `src/components/room/RoomScene.tsx` is presentational (props in, no data fetching); data and realtime live in `src/hooks/use-room.ts`.
- The interface is Arabic and right-to-left (`<html lang="ar" dir="rtl">`): write new copy in Arabic, use logical utilities (`start`/`end`, `text-start`) instead of left/right, and pass English service errors through `arabicError` in `src/lib/messages.ts`. Why: one language, no mirrored-layout bugs.
- The owner role lives in `public.user_roles` and is checked with `has_role()`; owner actions go through the `admin_*` database functions, which re-check the role, and the UI reads it via `isAdminQueryOptions`. Why: no hard-coded emails, and a student cannot grant themselves owner powers.
