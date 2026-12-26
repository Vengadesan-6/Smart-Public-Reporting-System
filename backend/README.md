# Smart Public Reporting System API

Express, Mongoose, MongoDB Atlas, and Socket.IO backend. Public complaint submission and ID tracking do not require accounts. Admin APIs require a short-lived JWT configured for the single administrator in the ignored backend `.env`.

## Environment and installation

Use Node.js 20.19 or newer. Keep the existing `PORT`, `CLIENT_URL`, and `MONGODB_URI` values in `backend/.env` unchanged. The admin settings are:

| Variable | Purpose |
| --- | --- |
| `ADMIN_USERNAME` | The single administrator's login name. |
| `ADMIN_PASSWORD_HASH` | A bcrypt hash (not a plaintext password). |
| `JWT_SECRET` | Random signing key; configure at least 32 characters. |

Generate a password hash locally from a non-echoed PowerShell prompt (run from `D:\Smart\backend`):

```powershell
$secure = Read-Host "Admin password" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $env:ADMIN_PASSWORD_TO_HASH = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  node --input-type=module -e "import bcrypt from 'bcryptjs'; console.log(await bcrypt.hash(process.env.ADMIN_PASSWORD_TO_HASH, 12))"
} finally {
  Remove-Item Env:\ADMIN_PASSWORD_TO_HASH -ErrorAction SilentlyContinue
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
}
```

Set `ADMIN_USERNAME` and copy the printed hash into `ADMIN_PASSWORD_HASH` in the local `.env`. Then generate a random JWT secret in the local terminal:

```powershell
node -e "console.log(require('node:crypto').randomBytes(64).toString('base64url'))"
```

Copy that generated value into `JWT_SECRET`. Do not paste credentials or secrets into source files, commits, chat, or frontend environment variables. `.env` is ignored by Git.

Install and run:

```powershell
cd D:\Smart\backend
npm install
npm run dev
```

Production-style start: `npm start`. Backend tests: `npm test`. The backend refuses to listen until MongoDB connects; Atlas network access and URI must be configured locally.

The frontend defaults to `http://localhost:5000`. To use another API origin, create an untracked `D:\Smart\.env.local` with `VITE_API_BASE_URL=http://localhost:5000`; `VITE_SOCKET_URL` may override the Socket.IO origin. Never put admin credentials or JWT signing keys in frontend environment variables.

Images are stored under `backend/uploads`, served from `/uploads/<filename>`, and validated by extension, MIME type, and file signature. Accepted types are JPG/JPEG, PNG, and WEBP; maximum image size is 5 MB.

## REST API

All paths below are relative to `http://localhost:5000`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/` | Public | Health check with live aggregate counts; returns 503 when database stats are unavailable. |
| POST | `/api/admin/login` | Public | Accept `{ "username": "...", "password": "..." }`; returns a 30-minute Bearer JWT on success. Login attempts are limited in-process. |
| GET | `/api/admin/me` | Admin | Validate the Bearer token and return the authenticated admin identity. |
| POST | `/api/complaints` | Public | Create complaint from JSON or multipart form. Optional image field is `image`. Required: `fullName`, `email`, `category`, `description`, `location`. Coordinates are optional but must be provided together. Response includes a generated complaint ID and public-safe fields only. |
| GET | `/api/complaints` | Admin | Paginated complaint list; supports `page`, `limit` (max 100), `category`, `status`, `sort=newest|oldest`, and `search` (complaint ID, name, category, location). |
| GET | `/api/complaints/stats/overview` | Public | Aggregate totals only: `total`, `pending`, `inProgress`, `resolved`, `rejected`. No complaint records are returned. |
| GET | `/api/complaints/:id` | Public | Track by complaint ID (`SPR-` plus 32 hex characters) or MongoDB ID. Personal contact data and internal resolution notes are excluded. |
| PUT | `/api/complaints/:id/status` | Admin | Update `status`; optional `resolutionNotes`, `priority`, and `assignedDepartment`. |
| DELETE | `/api/complaints/:id` | Admin | Delete a complaint and its local image. Returns HTTP 204. |

Admin calls must set `Authorization: Bearer <token>`. Invalid/expired tokens return 401. Allowed categories: `Road damage`, `Waste & garbage`, `Water issues`, `Street lighting`, `Drainage`, `Other`; statuses: `Pending`, `In Progress`, `Resolved`, `Rejected`; priorities: `Low`, `Medium`, `High`, `Critical`.

## Socket.IO events

Only the exact comma-separated frontend origins in `CLIENT_URL` are accepted. Complaint change events contain public-safe identifiers/status only; no name, email, or resolution notes are broadcast.

| Direction | Event | Payload / behavior |
| --- | --- | --- |
| Client → server | `joinComplaintRoom` | Send a complaint ID and optional acknowledgement callback. Existing complaints join `complaint:<complaintId>` and receive their current status. |
| Server → client | `newComplaint` | `{ complaintId, category, status, createdAt }`, after successful database creation. Contains no personal data. |
| Server → client | `complaintUpdated` | `{ complaintId, status, updatedAt }` after a persisted status change, and to a valid tracking-room subscriber. |
| Server → client | `dashboardStatsUpdated` | Aggregate counts after persisted complaint creation, update, and deletion. |

The Admin Dashboard uses authenticated REST calls for all complaint records. The shared Socket.IO feed only carries the public-safe event payloads above and cannot read or change complaints.

## Security notice

This is an academic prototype, not an official government service. Do not expose or deploy the unrestricted admin data and mutation APIs publicly without a production security review, stronger operational rate limiting, monitoring, privacy controls, and secure image storage. The admin password is stored as a bcrypt hash, signing secret remains server-side, public tracking excludes contact fields, and session JWTs expire after 30 minutes.
