# Tiffin: food delivery demo

A small Uber Eats-style app for India. Customers order food and track delivery; restaurant owners manage their menu and incoming orders.

- `backend/`: Express + TypeScript API, SQLite through Node's built-in `node:sqlite`
- `frontend/`: Next.js + TypeScript + Tailwind

## Demo target

This app is a demo target for nightshift and contains deliberate bugs and vulnerabilities. Run it only on localhost. Never deploy it.

## Run it

Needs Node 22.13 or later.

```
npm install
npm run dev
```

Open http://localhost:3000. The API runs on port 4000, and demo data is added on the first start.

## Demo logins

| Role | Email |
|---|---|
| Customer | `customer@example.com` |
| Owner, Dosa Darbar (Bengaluru) | `owner1@example.com` |
| Owner, Marine Slice Pizzeria (Mumbai) | `owner2@example.com` |
| Owner, Purani Dilli Rasoi (Delhi) | `owner3@example.com` |
| Owner, Nawab's Biryani (Hyderabad) | `owner4@example.com` |

All of them use the password set as `DEMO_PASSWORD` in `backend/src/seed/seed.ts`. If you change it, run `npm run seed`. You can also register a new customer in the app.

To follow an order from both sides, sign in as the customer in one browser and the owner in a private window.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts both apps with reload |
| `npm run build`, then `npm start` | Builds and runs the production version |
| `npm test` | Runs the backend tests |
| `npm run typecheck` | Type checks both apps |
| `npm run seed` | Resets the database. **Deletes all accounts and orders.** |

## Settings

Optional environment variables:

| Name | Default | Purpose |
|---|---|---|
| `PORT`, `HOST` | `4000`, `0.0.0.0` | API address |
| `API_URL` | `http://127.0.0.1:4000` | Where the frontend forwards `/api`. Set it when building, too |
| `DB_PATH` | `backend/data/app.db` | Database file |
| `PICKUP_DELAY_SECONDS` | `30` | Simulated wait before pickup |
| `DELIVERY_DELAY_SECONDS` | `60` | Simulated delivery time |
| `COOKIE_SECURE` | `false` | Set to `true` when serving over HTTPS |
| `REDIS_URL` | not set | Optional Redis cache for the home page filters, for example `redis://localhost:6379` after `docker compose up -d` |

## What is simulated

- Payments: cash on delivery or a demo option. No card details are requested and no money is taken.
- Delivery: after the owner marks an order ready, pickup and delivery happen on a timer.

Food photos are linked from Unsplash, so they need an internet connection. A placeholder is shown if one fails to load.
