# Crowd Management System

Operations dashboard for live venue occupancy, footfall, dwell time, demographics, visitor entry/exit records, and real-time movement alerts.

The UI talks only to the staging API. Historical metrics come from the analytics endpoints. Live occupancy and alerts come from Socket.IO (`live_occupancy` and `alert`), so those numbers are not polled.

## Run locally

```bash
npm install
npm run dev
```

Vite prints a local URL, usually http://localhost:5173.

## Production build

```bash
npm run build
npm run preview
```

`dist/` is a static site and can be hosted on Netlify, Vercel, or any static host.

## Configuration

The app defaults to `https://hiring-dev.internal.kloudspot.com`.

Override it with `VITE_API_BASE_URL` if the API host changes. Copy `.env.example` to `.env` and set the value there.

Sign in with the staging account from the assignment brief. The session token stays in `sessionStorage` and is cleared on logout or when the tab closes.
