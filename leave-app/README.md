# Leave desk (MERN, role-based access control)

Needs Node 20.6+ and MongoDB (local or Atlas).

    cd server && cp .env.example .env   # edit the values
    npm install && npm run seed && npm start
    # second terminal
    cd client && npm install && npm run dev

Open http://localhost:5173 and log in with your admin credentials.
Add a manager first, then employees assigned to that manager.

| Action | Employee | Manager | Admin |
|---|---|---|---|
| Apply for leave, view own | yes | yes | no |
| Approve or reject | no | own team | users with no manager |
| Manage users | no | no | yes |

RBAC is enforced on the server (`auth` and `allow` middleware). The UI only hides tabs.
