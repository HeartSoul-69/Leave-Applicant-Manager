# Leave Desk

An employee leave management system built with the MERN stack, with role-based access control (RBAC). Employees apply for leave, managers approve or reject it, and an admin manages users.

## Features

- JWT login with bcrypt password hashing
- Three roles: employee, manager and admin
- Apply for Casual, Sick or Earned leave, with overlap checks
- Managers review requests from their own team only
- Admin adds users, assigns roles and managers, and activates or deactivates accounts
- Permissions enforced on the server, not just hidden in the UI

## Tech stack

- **Frontend:** React 18, Vite, plain CSS
- **Backend:** Node.js, Express 5
- **Database:** MongoDB with Mongoose

## Roles and permissions

| Action | Employee | Manager | Admin |
|---|---|---|---|
| Apply for leave and view own requests | Yes | Yes | No |
| Approve or reject leave | No | Own team | Users with no manager |
| Manage users | No | No | Yes |

## Getting started

### Prerequisites

- Node.js 20.6 or later
- MongoDB, running locally or on Atlas

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd leave-app
```

### 2. Set up the backend

```bash
cd server
npm install
cp .env.example .env
```

Edit `.env`:

| Variable | Description |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | A long random string used to sign tokens |
| `ADMIN_EMAIL` | Email for the first admin |
| `ADMIN_PASSWORD` | Password for the first admin |

Create the admin account and start the API:

```bash
npm run seed
npm start
```

The API runs on `http://localhost:5000`.

### 3. Set up the frontend

In a second terminal, from the project root:

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`.

## Usage

1. Log in as the admin.
2. Add a user with the **manager** role.
3. Add an **employee** and assign that manager.
4. Log in as the employee and apply for leave.
5. Log in as the manager and approve or reject the request.

## API endpoints

All routes except login need an `Authorization: Bearer <token>` header.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/login` | Public | Log in |
| GET | `/api/leaves/mine` | Employee, manager | List own requests |
| POST | `/api/leaves` | Employee, manager | Apply for leave |
| GET | `/api/leaves/team` | Manager, admin | List requests to review |
| PATCH | `/api/leaves/:id` | Manager, admin | Approve or reject |
| GET | `/api/users` | Admin | List users |
| POST | `/api/users` | Admin | Add a user |
| PATCH | `/api/users/:id` | Admin | Change role, manager or access |

## Project structure

```
leave-app/
├── client/          # React app
│   └── src/
├── server/
│   ├── index.js     # API routes and RBAC middleware
│   ├── models.js    # User and Leave schemas
│   └── seed.js      # Creates the admin account
└── README.md
```

## Future improvements

- Leave balances
- Password reset
- Login rate limiting
- HttpOnly cookies instead of `localStorage` for the token
