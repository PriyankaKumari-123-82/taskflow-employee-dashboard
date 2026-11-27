# TaskFlow Employee Dashboard

A responsive React dashboard that combines employee tasks from mock CRM and Helpdesk REST APIs, then prioritizes them by completion state, deadline, and urgency.

## Features

- Express mock APIs for CRM and Helpdesk tasks
- Independent API loading with partial-failure handling and retry
- Employee and status filters
- Deadline/urgency prioritization and source links
- Team workload and completion overview
- Status and source performance reports
- Interactive notification and display settings
- Session-based authentication with protected APIs and logout
- Responsive desktop, tablet, and mobile layout

## Run locally

Requirements: Node.js 20.19+ (or 22.12+) and npm.

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. The API runs on `http://localhost:3000`.

Demo login:

- Email: `alex@taskflow.dev`
- Password: `Taskflow123!`

## Production

```bash
npm run build
npm start
```

Open `http://localhost:3000`. Set `PORT` to use a different port.

## API endpoints

- `GET /api/crm/tasks`
- `GET /api/helpdesk/tasks`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`

Append `?fail=true` to either endpoint to simulate an outage and test partial failure handling.

## Deployment

The project can be deployed as a Node web service (for example on Render or Railway). Use `npm install && npm run build` as the build command and `npm start` as the start command. No live demo is currently published.
