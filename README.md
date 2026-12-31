# Study Arena

Build a full-stack real-time virtual study room web application (similar to a co-working space / study workspace) with a modern, warm, cozy classroom aesthetic.



Core Features & Requirements:

1. Authentication & User Profiles:

   - Simple email/password or username login/signup using Supabase Auth.

   - Each user sets a Display Name, Study Subject/Goal (e.g., "GIT Module", "Anatomy"), and chooses an avatar style (male/female student).



2. Interactive Virtual Classroom (The Workspace):

   - A visual classroom background featuring multiple desks arranged in rows, bookshelves, warm lighting, and large windows.

   - Interactive Seats: Users can click on any empty desk to "Sit & Start Studying". Once seated, their character avatar appears at that desk.

   - Desk Status Card: Under each occupied desk, display a sleek dark-themed floating badge showing:

     * User's Name

     * Current Subject/Status (e.g., "Studying GIT")

     * Live running timer (HH:MM:SS) counting their current study session.



3. Live Top 10 Leaderboard (Wall Board):

   - A digital leaderboard mounted on the classroom wall (top-left) showing the Top 10 students ranked by total accumulated study hours, updating in real-time.



4. Strict Anti-Distraction / Focus Lock (Crucial Feature):

   - Implement the Page Visibility API (`visibilitychange` and `window.onblur`).

   - If a user switches browser tabs, minimizes the window, or leaves the app while seated:

     * Trigger a 10-second warning countdown with an alert sound.

     * If they do not return within 10 seconds, automatically pause their timer, kick them out of the seat (freeing the desk), and log the session time up to that point.



5. Real-Time Sync & Database (Supabase):

   - Use Supabase Realtime so all friends in the room see each other sit, leave, and watch timers update live without refreshing the page.

   - Store total study hours per user in the database for the leaderboard.



6. Controls & UI:

   - Clean bottom toolbar with buttons to: "Leave Seat / Take a Break", "Change Subject", and a toggle for "Lo-fi / Rain Ambient Sound".

   - Responsive design that works smoothly on both desktop laptops and mobile screens.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://focus-desk-study-arena.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/b63595cf-36c0-54fb-81bf-3cc64f955107).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
