# Cadence

Cadence is a collaborative task-management workspace with a React interface, an Express API, role-based permissions, and live updates over WebSockets. Tasks and account data are stored in a local JSON file.

## Requirements

- Node.js 22.12 or newer
- npm

## Setup

```powershell
npm install
Copy-Item .env.example .env
```

Set `SESSION_SECRET` in `.env` to a private random value of at least 16 characters. For example, generate one with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

The development server can use an automatically generated, temporary secret if `SESSION_SECRET` is omitted; sessions will then be invalidated when the server restarts. Production requires a configured secret.

## Run

```powershell
npm run dev
```

To build and run the production app:

```powershell
npm run build
$env:NODE_ENV = "production"
npm start
```

The server listens on port `3000` by default. Set `PORT` to change it. Production deployments must provide `SESSION_SECRET` and persist the `data` directory, which contains `db.json`.

## Features

- Task board, searchable list, overview, activity feed, and team presence
- Task creation and editing with statuses, priorities, categories, due dates, and assignees
- Server-enforced admin, owner, and assignee permissions
- Scrypt password hashing and signed, 24-hour bearer tokens
- Live task, activity, and presence updates over WebSockets
- In-memory API and WebSocket traffic inspector

## API

All REST endpoints are served from `/api`. The main routes are:

| Method | Route | Access |
| --- | --- | --- |
| `GET` | `/api/health` | Public |
| `POST` | `/api/auth/register` | Public |
| `POST` | `/api/auth/login` | Public |
| `GET` | `/api/auth/me` | Authenticated |
| `GET` | `/api/users` | Authenticated |
| `PATCH` | `/api/users/:id/role` | Admin |
| `GET` | `/api/tasks` | Authenticated |
| `POST` | `/api/tasks` | Authenticated |
| `POST` | `/api/tasks/seed` | Authenticated |
| `PATCH` | `/api/tasks/:id` | Admin, owner, or assignee (status only) |
| `DELETE` | `/api/tasks/:id` | Admin or owner |
| `GET` | `/api/activities` | Authenticated |

WebSocket clients connect at `/ws` and authenticate by sending a token frame.

## Checks

```powershell
npm run lint
npm run build
```

`npm run lint` runs the TypeScript compiler with `noEmit`; this project does not currently define a test suite.
