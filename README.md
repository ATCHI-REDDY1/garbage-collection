# CivicPulse — AI-Based Public Grievance & Civic Issue Reporting System

A full-stack civic grievance reporting web application connecting citizens with municipal departments using automatic Python NLP categorization, department routing, priority assignment, location capture, progress tracking, and resolution notifications.

## Features
- **Citizen Portal:** Register/sign in, submit grievances with description, location (Browser Geolocation GPS, interactive ward map picker, or manual address), and optional photo upload.
- **Live Python AI Categorization (`ai_service/classifier.py`):** Zero-dependency Python TF-IDF/Naive-Bayes weighted classifier analyzes complaint text in real time, predicts the category, responsible department, target SLA, priority (`High` / `Medium` / `Low`), confidence score, matched keywords, and reasoning.
- **Automatic Department Routing:**
  | Issue Category | Department |
  | --- | --- |
  | Garbage Collection | Sanitation |
  | Streetlight Issue | Electrical Maintenance |
  | Drainage Blockage | Drainage |
  | Water Supply | Water Supply |
  | Road Damage | Roads |
  | General Civic Issue | Municipal Administration |
- **Progress Tracking:** Every complaint receives a unique tracking ID (e.g., `CIVIC1025`) with a visual stepper (`Submitted` → `Assigned` → `In Progress` → `Resolved`) and full audit timeline.
- **Department Operations Hub:** Staff and Admin dashboard with KPI cards, workload & priority charts, filters/search, priority review, reassignment, status updates, and official resolution notes.
- **Notifications & Resolution Confirmation:** Citizens automatically receive notifications on submission, progress updates, and resolution — and can **confirm resolution** or **reopen the complaint** if the issue remains.
- **Database options:** Supabase Postgres for cloud deployment, MySQL, or zero-setup local SQLite (Node 24's built-in `node:sqlite`).

## Project Structure
```text
├── ai_service/
│   ├── classifier.py        # Zero-dependency Python NLP classifier & priority engine
│   └── README.md
├── frontend/                # React.js + Vite frontend
│   └── src/
│       ├── components/      # Navbar, LocationPicker, ComplaintTimeline, StatusBadge
│       ├── context/         # AuthContext & notifications polling
│       └── pages/           # Home, Login, ReportIssue, MyComplaints, TrackComplaint,
│                            # DepartmentDashboard, Notifications
├── backend/                 # Node.js + Express.js backend
│   └── src/
│       ├── middleware/      # Scrypt password hashing, HMAC tokens, role guards
│       ├── routes/          # auth, ai, complaints, departments, notifications, analytics
│       └── services/        # Python classifier bridge with JS fallback
├── database/                # Supabase/MySQL/SQLite adapter, schemas, seed, migration
│   ├── index.js
│   ├── seed.js
│   ├── migrate-sqlite-to-supabase.js
│   ├── schema.supabase.sql
│   └── schema.mysql.sql
├── api/
│   └── index.js             # Vercel serverless entry point
├── .env.example
└── package.json
```

## Quick Start

```bash
# 1. Start the server (serves both API and built React UI on http://localhost:5000)
npm start
```

Or run backend and frontend separately in development:
```bash
npm run dev:server   # API on http://localhost:5000 (or npm run dev:backend)
npm run dev:client   # Vite dev server on http://localhost:5173 (or npm run dev:frontend)
```

Other helpful commands:
```bash
npm run build        # Rebuild React production bundle into frontend/dist
npm run test:ai      # Run Python AI classifier self-test
```

## Supabase + Vercel Deployment

The Vercel deployment uses Supabase Postgres for application records and Supabase Storage for complaint photos. Do not put the Supabase service-role key in the React client or commit it to the repository.

1. Create a Supabase project and open its **SQL Editor**. Run the contents of `database/schema.supabase.sql`.
2. In **Storage**, create a public bucket named `civic-uploads`. Limit allowed file types to images. The app limits new uploads to 3 MB to fit Vercel's request-size limit.
3. If you want to keep the data already in local SQLite, migrate it before starting the deployed app (the target Supabase tables must still be empty). On Windows PowerShell, set the connection values in your local shell and run:
   ```powershell
   $env:DATABASE_URL = 'your Supabase Postgres connection string'
   $env:SUPABASE_URL = 'https://your-project.supabase.co'
   $env:SUPABASE_SERVICE_ROLE_KEY = 'your service-role key'
   $env:SUPABASE_STORAGE_BUCKET = 'civic-uploads'
   npm run migrate:supabase
   ```
   Use the connection string from Supabase's **Connect** panel. The migration copies departments, users, staff, complaints, timelines, and notifications while preserving IDs. It also uploads existing complaint photos from `backend/uploads`. It refuses to copy into tables that already contain rows.
4. Push this project to a Git provider, import it into Vercel, and set these **Project → Settings → Environment Variables** for Production (and Preview if needed):

   | Variable | Value |
   | --- | --- |
   | `DB_MODE` | `supabase` |
   | `DATABASE_URL` | Supabase Postgres connection string |
   | `SUPABASE_URL` | Supabase project URL |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key |
   | `SUPABASE_STORAGE_BUCKET` | `civic-uploads` |
   | `JWT_SECRET` | A new, long random secret |
   | `ADMIN_SETUP_KEY` | A private one-time key for creating the first admin |
   | `NODE_ENV` | `production` |
   | `SEED_DEMO_USERS` | `false` |
   | `SEED_DEMO_COMPLAINTS` | `false` |

   Keep the Vercel **Root Directory** at the repository root. The included `vercel.json` builds the Vite client and routes `/api/*` to the Express function.
5. Deploy, then check `https://your-deployment.vercel.app/api/health`. It should report `"db_engine":"supabase"`. Use the app's first-admin setup with the `ADMIN_SETUP_KEY` value, then create staff accounts through the admin tools.

Vercel does not provide a persistent local disk, so the Supabase configuration stores photo files in the bucket. The production AI classifier uses the built-in Node.js fallback; the Python classifier remains available when running the app on a regular Node.js server.

## Switching to MySQL
1. Import the schema into MySQL:
   ```bash
   mysql -u root -p < database/schema.mysql.sql
   ```
2. Copy `.env.example` to `.env` and set:
   ```env
   DB_MODE=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_password
   DB_NAME=civic_grievance
   ```
3. Restart `npm start`. Seeded departments, users, and sample complaints (`CIVIC1021`–`CIVIC1026`) will be inserted automatically on first boot.

## Demo Accounts
| Role | Email | Password |
| --- | --- | --- |
| Citizen | `aarav@citizen.local` | `citizen123` |
| Citizen | `priya@citizen.local` | `citizen123` |
| Admin (All Departments) | `admin@civic.gov` | `admin123` |
| Sanitation Staff | `sanitation@civic.gov` | `staff123` |
| Electrical Maintenance | `electrical@civic.gov` | `staff123` |
| Drainage Staff | `drainage@civic.gov` | `staff123` |
| Water Supply Staff | `water@civic.gov` | `staff123` |
| Roads Staff | `roads@civic.gov` | `staff123` |

## Sample Tracking IDs
- `CIVIC1025` — Garbage Collection (`In Progress`, Sanitation)
- `CIVIC1024` — Streetlight Issue (`Resolved`, awaiting citizen confirmation)
- `CIVIC1023` — Open manhole & sewage overflow (`Assigned`, High priority)
- `CIVIC1022` — Pipeline burst (`In Progress`, High priority)
- `CIVIC1021` — Deep pothole (`Resolved` & citizen-confirmed)
- `CIVIC1026` — Park bench repainting (`Submitted`, Low priority)
