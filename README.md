# Ekbag server

The API of **Ekbag**, a blood donation app for Bangladesh. "Ek bag" (এক ব্যাগ) means one bag of blood.

- **Live site:** https://ekbag-client.vercel.app
- **Live API:** https://ekbag-server.vercel.app
- **Client code:** https://github.com/ifahimhasan/ekbag-client

## What it does

- Register and log in with email and password (Better Auth), with a 15 minute JWT for every private route
- Three roles, checked on the server for each request: donor, volunteer and admin
- Donation requests with a fixed life: pending, in progress, then done or canceled
- Two people cannot accept the same request, and nobody can donate to their own request
- A blocked user cannot create or accept a request, even with an old token
- A donor's email is only shown while their donation is in progress
- Donor search by blood group, district and upazila, including the groups that match
- Card payments with Stripe. A payment is saved only after Stripe confirms it
- Numbers for the dashboard: donors, funds, requests per day, week and month
- A blood donation chatbot with Gemini. When a model is busy it moves to another one, and a built-in guide answers when none is available
- Pages and filters on every list

## Built with

Express 5, TypeScript, MongoDB and Better Auth.

| Package | Why |
| --- | --- |
| `express` | The web server |
| `mongodb` | The database driver |
| `better-auth` | Accounts, sessions and JWT |
| `jose` | Checks the JWT |
| `stripe` | Card payments |
| `zod` | Checks everything that comes in |
| `helmet`, `cors`, `express-rate-limit` | Safety |
| `dotenv` | Reads `.env` |
| `vitest` | Tests |

## Run it on your computer

You need Node.js 22 and a MongoDB database (Atlas or local).

```bash
npm install
cp .env.example .env   # then fill it in
npm run seed           # sample people, requests and funds
npm run dev            # http://localhost:5000
```

`npm run seed` only adds or renews its own sample accounts, requests and funds. Real accounts stay as they are.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the server and restarts it after a change |
| `npm test` | Runs the tests (needs a MongoDB on your computer) |
| `npm run typecheck` | Checks the types |
| `npm run seed` | Fills the database with samples |
| `npm run make-admin -- someone@example.com` | Makes a person an admin |

## Routes

| Method and path | Who |
| --- | --- |
| `/api/auth/*` | Everyone |
| `GET /api/donors`, `GET /api/donors/reach` | Everyone |
| `GET /api/donation-requests` | Everyone, pending requests only |
| `POST /api/donation-requests` | Logged in and not blocked |
| `GET /api/donation-requests/mine` | Logged in |
| `GET /api/donation-requests/all` | Volunteer, admin |
| `GET /api/donation-requests/:id` | Logged in |
| `PATCH`, `DELETE /api/donation-requests/:id` | The owner, admin |
| `PATCH /api/donation-requests/:id/status` | The owner while in progress, volunteer, admin |
| `POST /api/donation-requests/:id/donate` | Logged in and not blocked, not the owner |
| `GET`, `PATCH /api/users/me` | Logged in |
| `GET /api/users`, `PATCH /api/users/:id/status`, `PATCH /api/users/:id/role` | Admin |
| `GET /api/fundings`, `POST /api/fundings/intent`, `POST /api/fundings/confirm` | Logged in |
| `GET /api/stats` | Volunteer, admin |
| `POST /api/assistant`, `POST /api/contact` | Everyone |

## Folders

```
src/
  config/      environment and database
  lib/         Better Auth and Stripe
  middleware/  login, role and error checks
  modules/     one folder per subject: routes, service, validation
  scripts/     seed and make-admin
tests/
```
