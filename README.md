# Melvin Raja K — Portfolio

A React + Vite portfolio with a Node/Express API for admin authentication and persistent contact messages. Portfolio content edits remain browser-local.

## Run locally

1. Install Node.js 20 or newer and run `npm install`.
2. Copy `.env.example` to `.env` and set a private `ADMIN_USERNAME` and strong `ADMIN_PASSWORD`.
3. Run `npm run dev` and open `http://127.0.0.1:5173`.

The single dev command starts the API at `127.0.0.1:3001` and Vite at `127.0.0.1:5173`. Vite uses a strict port and proxies `/api` requests to the API; if either port is occupied, startup reports the conflict instead of silently switching ports. Do not run extra standalone Vite instances alongside this command.

Set `ADMIN_SESSION_SECRET` to a random server-only secret (at least 32 bytes) to keep existing login sessions valid across API restarts. Without it, a fresh secret is generated at startup and sessions are invalidated whenever the API restarts. Never use a `VITE_` prefix for credentials or secrets.

## Admin and portfolio storage

- `/admin/login` authenticates against credentials configured on the server. The API returns a signed, expiring bearer token; the browser keeps it in `sessionStorage`, and protected routes verify it with the API.
- Contact submissions are validated, rate-limited, and stored in `server/data/contact-messages.json`. The protected Admin → Contact inbox supports listing, reading, marking as read, and deleting messages.
- Email notification is optional. To enable it, configure `CONTACT_TO_EMAIL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, and `SMTP_PASS` in `.env`. Use port 465 with `SMTP_SECURE=true`, or port 587 with `SMTP_SECURE=false` (STARTTLS). Messages are still stored when email is not configured or delivery fails.
- `API_PORT` defaults to `3001`; `API_HOST` defaults to `127.0.0.1`. Only bind to `0.0.0.0` when required by your host.
- Profile, About, skills, projects and theme remain in browser `localStorage` (`portfolio_profile`, `portfolio_about`, `portfolio_skills`, `portfolio_projects`, `portfolio_settings`). These edits and uploaded images are not shared with other browsers. Image uploads accept JPG, PNG and WebP (up to 8 MB input) and are resized/compressed before saving.

For production, deploy the API alongside the static Vite build and configure the hosting reverse proxy to route `/api/*` to Node; Vite's proxy is development-only. Use HTTPS and strong unique server credentials/secrets.

## Supplied 3D files

The original Blender files in `3d design element/` are preserved and linked from the hero as source downloads. The supplied toy-car model is exported as a GLB at `public/models/toy-car.glb` and shown in the hero's compact Three.js preview. The other three original `.blend` files remain available as downloads; Blender authoring files are not directly renderable in a web browser.

The supplied profile photo is used as the initial hero portrait. You can replace it in Admin → Profile.
