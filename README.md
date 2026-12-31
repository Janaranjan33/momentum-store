# Momentum Store

Starter MERN application shell with a Vite/React client and Express/Mongoose API.

## Requirements

- Node.js and npm
- MongoDB running locally (default URI: `mongodb://127.0.0.1:27017/watch_store`)

## Setup

In `server`, copy `.env.example` to `.env`, set `MONGO_URI` to your local MongoDB or Atlas URI, and set a random `SESSION_SECRET` of at least 32 characters. In `client`, copy `.env.example` to `.env` and point `VITE_API_TARGET` at the server's `PORT`.

Install dependencies in both applications:

```sh
cd server && npm install
cd ../client && npm install
```

Run each application in a separate terminal:

```sh
cd server && npm run dev
```

```sh
cd client && npm run dev
```

Before the first run, seed the starter catalog from `server/` with `npm run seed:products`. Product descriptions, prices, stock, categories, and image paths are stored in MongoDB. Product image files are served from `client/public/assets`.

Vite serves the frontend and proxies `/api` requests to the `VITE_API_TARGET` in `client/.env`. Set it to the same port as `PORT` in `server/.env`. `GET /api/health` returns Express and MongoDB status; it responds with HTTP 503 while MongoDB is disconnected.

Create the first administrator interactively with `npm run create:admin` from `server/`. Customer registrations always receive the customer role; the role cannot be selected in the public registration form.

Registration creates customer accounts in MongoDB. Passwords are bcrypt-hashed, and signed-in users keep a MongoDB-backed session in an HTTP-only cookie. Administrator product create, edit, and archive endpoints require the admin role.

## Deploy to Render

Deploy the repository root as a **Blueprint** using `render.yaml`. It creates two services:

- `momentum-store`: Node/Express API launched from `server/`, with `/` as its liveness check.
- `momentum-storefront`: Static Vite site rooted at `client`, with SPA route rewrites.

The Blueprint wires the API's `RENDER_EXTERNAL_URL` into the client's build-time `VITE_API_BASE_URL`. Render generates `SESSION_SECRET`; the API allows the known Netlify and Vercel production origins plus any comma-separated origins in `CLIENT_ORIGIN`. Add your MongoDB Atlas connection string as `MONGO_URI`, and ensure Atlas network access permits the Render service to connect. For custom frontend domains, add their exact HTTPS origins to `CLIENT_ORIGIN`. Render checks `/` for process liveness; `/api/health` separately reports MongoDB readiness and returns 503 while the database is disconnected. Do not set a fixed `PORT`; Render supplies it at runtime.

The Vite proxy remains for local development only; production browser requests use `VITE_API_BASE_URL`. A healthy deployment requires MongoDB to be reachable and the database user in `MONGO_URI` to have access to the configured database.

## Deploy the storefront to Netlify

The root `netlify.toml` builds the Vite app from `client/`, publishes `client/dist`, and routes SPA paths back to `index.html`. In Netlify, set `VITE_API_BASE_URL` to `https://momentum-store-e6zk.onrender.com` (without a trailing slash), then trigger a new deploy because Vite embeds this value during build. On Render, set `CLIENT_ORIGIN` to `https://momentumstore.netlify.app` so credentialed browser requests pass CORS. If using a Netlify custom domain, set that exact origin instead.

For Vercel, set the project Root Directory to `client`; Vercel will use `client/vercel.json` to rewrite client-side routes to the Vite app. The production API origin is set in `client/.env.production`. Add the exact deployed Vercel origin to the API's comma-separated `CLIENT_ORIGIN` (the current production URL is `https://momentumstore-ecru.vercel.app`).
