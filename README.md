# DFIR Case Manager

Local, offline corporate digital forensics case management (Magnet ATLAS–style replacement).

Runs on your lab LAN via Docker (Synology NAS friendly). No cloud dependency.

## What v1 includes

- Personal logins with roles: Submitter, Intake Admin, Examiner, System Admin, Analytics
- Intake form → case IDs `CSE-YY-####` and evidence IDs `EVD-YY-CASE####-ITEM####`
- Workflow: Submitted → Assigned → In Progress → Review → Closed
- Tasks: Intake, Imaging, Processing, Investigation, Report, Technical Review, Admin Review
- Self-assign; peer Tech/Admin review (no self-review)
- Evidence custody log with electronic signature + COC PDF
- Printable labels (Case ID, Evidence ID, QR to case LAN URL)
- Submitter portal: own cases + read-only reports only
- Tools/hardware catalog + validation export
- Open/closed analytics PDF
- Rolling PostgreSQL backups

---

## Install on Synology NAS (Docker)

### Requirements

- Synology DSM with **Container Manager** (or Docker package)
- ~2 GB free RAM for app + Postgres
- A shared folder for optional host mounts (optional; named volumes work fine)

### 1. Copy the project onto the NAS

From a PC on your network, copy this folder to the NAS, for example:

`/volume1/docker/dfir-case-manager`

You can use File Station, `scp`, or Synology Drive.

### 2. Create an environment file

In the project folder, create `.env` (do not commit this file):

```bash
cd /volume1/docker/dfir-case-manager
cp .env.example .env
```

Edit `.env` and set strong values:

```env
POSTGRES_PASSWORD=replace-with-strong-db-password
SESSION_SECRET=replace-with-a-long-random-string-at-least-32-chars
APP_BASE_URL=http://YOUR-NAS-IP:3000
APP_PORT=3000
SEED_PASSWORD=ChangeMe!2026Lab
RUN_SEED=true
```

**Important**

- `APP_BASE_URL` must be the URL people (and QR labels) use on your LAN, e.g. `http://192.168.1.50:3000` or `http://dfir-nas.local:3000`.
- Change `SEED_PASSWORD` before first start, or change all seeded passwords immediately after first login.
- Generate a session secret, e.g. `openssl rand -hex 32`.

### 3. Build and start

**SSH (recommended):**

```bash
cd /volume1/docker/dfir-case-manager
sudo docker compose up -d --build
```

**Container Manager UI:**

1. Open Container Manager → Project → Create
2. Path: the folder containing `docker-compose.yml`
3. Use the `.env` file you created
4. Build and start the project

First start applies database migrations and seeds demo users.

### 4. Open the app

Browse to `http://YOUR-NAS-IP:3000` (or your `APP_BASE_URL`).

### 5. Seeded accounts (change passwords)

Default password is whatever you set in `SEED_PASSWORD` (example: `ChangeMe!2026Lab`):

| Email | Role |
|---|---|
| `admin@lab.local` | System Admin |
| `intake@lab.local` | Intake Admin |
| `examiner1@lab.local` | Examiner |
| `examiner2@lab.local` | Examiner |
| `submitter1@lab.local` | Submitter |
| `submitter2@lab.local` | Submitter |
| `analytics@lab.local` | Analytics |

Sign in as **admin**, open **Admin**, set the LAN base URL if needed, create real users, then disable or re-password seed accounts.

### 6. Firewall / LAN only

Keep port `3000` (or your chosen `APP_PORT`) on the lab LAN only. Do not expose it to the internet unless you add VPN / reverse-proxy auth later.

---

## Day-to-day operations

### Stop / start / update

```bash
cd /volume1/docker/dfir-case-manager
sudo docker compose down
sudo docker compose up -d --build
```

### Backups

- In-app: **Admin → Run backup now** (keeps the newest 14 SQL dumps in the `dfir_backups` volume)
- Also enable Synology Hyper Backup / Snapshot Replication on the Docker volume folder for belt-and-suspenders recovery

List containers/volumes:

```bash
sudo docker compose ps
sudo docker volume ls | grep dfir
```

### Restore (advanced)

1. Stop the app: `sudo docker compose stop app`
2. Restore a `.sql` dump into Postgres (from the backups volume)
3. Start again: `sudo docker compose start app`

---

## Local development (optional)

Requires Node 22+ and PostgreSQL.

```bash
cp .env.example .env
# point DATABASE_URL at local Postgres
npm install
npx prisma migrate dev
npm run db:seed
npm run dev
```

Open http://localhost:3000

---

## Typical workflow

1. Submitter (or intake) creates a case via **New intake**
2. Examiner opens the queue and clicks **Assign to me**
3. Intake/examiner logs custody movements with e-signature; prints evidence labels
4. Examiner completes task checklist
5. Peer examiner completes **Technical Review** and **Admin Review**
6. Case is closed; submitter can view the published report attachment only

---

## Support notes

- Data lives in Docker volumes: Postgres, uploads, backups
- Attachments marked **Report** are visible to the case submitter; other files stay lab-only
- External no-login intake form is planned for v2; v1 stays on the lab LAN
