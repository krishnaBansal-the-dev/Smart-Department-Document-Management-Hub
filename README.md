# Folio — Smart Department Document Management Hub

An intelligent, privacy-first web portal that turns raw scanned college documents (PDFs and images) into an organized, searchable, connected, and tamper-evident digital archive.

Built with **plain JavaScript (MERN)**, **BullMQ + Redis**, **offline `tesseract.js` OCR**, and **local `all-MiniLM-L6-v2` embeddings**.

---

## 1. Key Capabilities

- **Multi-Format Batch Upload & Offline OCR:** Drag-and-drop batch upload for `PNG`, `JPG`, `TIFF`, `WEBP`, and multi-page digital/scanned `PDF`s. Extracts digital PDF text layers first (`pdfjs-dist`), or preprocesses scans (`sharp`) and runs offline `tesseract.js` OCR with live SSE progress and SHA-256 duplicate detection.
- **14-Category Auto-Sorting & Entity Extraction:** Classifies documents across **Faculty**, **Department**, and **Students** using weighted keyword rules + local embedding-similarity fallback (`Xenova/all-MiniLM-L6-v2`), flagging uncertain scans to **Needs Review**. Extracts `DD/MM/YYYY` dates (normalized to ISO `YYYY-MM-DD`), names, roll numbers, grant amounts, and reference numbers.
- **Smart Search & CSV Export:** Supports **Keyword**, **Meaning** (semantic), and **Hybrid** (Reciprocal Rank Fusion) search across filenames, metadata, and OCR text, with flexible date queries (`2025-08-14`, `14/08/2025`, `August 2025`), highlighted snippets, and formula-safe CSV export.
- **Split-Screen Viewer & Non-Overwriting Versions:** Side-by-side scan viewer (zoom, rotate, multi-page navigation) with inline metadata editing, `v1`/`v2` version history + field diffs, archive/restore, and Admin-only permanent delete.
- **Server-Side RBAC & Student Isolation:** 5 roles (`Admin`, `Faculty`, `Staff`, `Viewer`, `Student`) enforced centrally in [`server/src/services/accessFilter.js`](server/src/services/accessFilter.js). Sensitive categories (`UFM Case`, `Faculty Evaluation`) are never exposed to students/viewers and are blocked from external AI/Vision APIs. Aadhaar and phone numbers are redacted for `Student` and `Viewer` roles.
- **Immutable Hash-Chained Audit Trail:** Append-only `AuditLog` collection where every row's SHA-256 hash chains to the previous row's hash, with integrity verification (`/api/audit/verify`) and CSV export.
- **Document Relationship Graph:** Auto-links documents sharing reference numbers and visualizes connections interactively with `@xyflow/react`.

---

## 2. Architecture

```text
Browser (React + Vite + React Flow)
   │  HTTP / SSE (/api/jobs/:id/events)
   ▼
Express API (server/src/app.js)
   ├── Auth & RBAC Guards (httpOnly cookie + CSRF + accessFilter.js)
   ├── Multer Upload + SHA-256 Duplicate Check ──► BullMQ / Redis Queue
   └── Audit Service (SHA-256 hash chain)             │
                                                      ▼
                                            Worker (server/worker/index.js)
                                               ├── readPdf.js (pdfjs-dist / sharp)
                                               ├── ocr.js (tesseract.js, offline)
                                               ├── classify.js (rules + embeddings)
                                               ├── extract.js (dates, names, IDs, amounts)
                                               └── linkService / Chunk embeddings
                                                      │
                                                      ▼
                                            MongoDB (Documents, Versions, Chunks, Links, Audit)
```

---

## 3. Categories & Role-Based Access

### The 14 Categories
| Group | Categories | Student-Visible | Sensitive (`allowExternalAI = false`) |
| :--- | :--- | :--- | :--- |
| **Faculty** | Research Paper, Patent, Grant / Sanction Letter, Faculty Evaluation | No | Faculty Evaluation |
| **Department** | Circular / Notice, Meeting Minutes, Budget / Purchase, Accreditation / Report, Event / Seminar | No | No |
| **Students** | Internship Certificate, Scholarship Form, B.Tech Project Report | **Own verified only** | No |
| **Students** | UFM Case (disciplinary) | **No** | **Yes** |
| **Students** | Other Student Record | No | No |

### Permission Matrix
| Action | Admin | Faculty | Staff | Viewer | Student |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Upload & Edit Metadata | Yes | Yes | Yes | No | No |
| View UFM / Faculty Evaluation | Yes | No | No | No | No |
| View Student Docs | All | Non-UFM | Non-UFM | No | Own verified Internship / Scholarship / Project |
| Version Upload / Archive / Restore | Yes | Yes | Yes | No | No |
| Permanent Delete | **Yes** | No | No | No | No |
| Search & Highlighted Snippets | All | Scoped | Scoped | Non-sensitive published | Own allowed docs only |
| Export CSV (Documents) | Yes | Scoped | Scoped | No | No |
| View & Verify Audit Log | **Yes** | No | No | No | **Never** |
| Manage Users | **Yes** | No | No | No | No |

---

## 4. Tech Stack

- **Frontend:** React 19, Vite 7, React Router 7, `@xyflow/react`, `pdfjs-dist`, `lucide-react`, `@fontsource/{newsreader,dm-sans,jetbrains-mono}`
- **Backend:** Node.js (≥ 22), Express 5, Mongoose 8, Multer, `bcryptjs`, `helmet`, `express-rate-limit`
- **Queue & Cache:** BullMQ + Redis (`ioredis`) — with `IN_PROCESS_JOBS=true` mode for single-process demos
- **Offline OCR & AI:** `tesseract.js` (`eng.traineddata`), `sharp`, `pdfjs-dist`, `@huggingface/transformers` (`Xenova/all-MiniLM-L6-v2`, 384-dim vectors)
- **Tests:** Node built-in test runner (`node --test`), `supertest`, `mongodb-memory-server`

---

## 5. Quick Start

### First-time setup

From the repository root in PowerShell:

```powershell
npm ci
npm ci --prefix client
npm ci --prefix server
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
if (!(Test-Path client/.env)) { Copy-Item client/.env.example client/.env }
npm run ocr:download --prefix server
npm run model:download --prefix server
```

### Option A: Demo Mode (Temporary Database)

Starts a temporary MongoDB and in-process OCR with seven demo accounts and **32 documents across all 14 categories**. The first launch downloads MongoDB if it is missing from the cache.

```powershell
$env:APP_ORIGIN = 'http://127.0.0.1:3000'
$env:DEMO_PASSWORD = Read-Host 'Choose a demo password (at least 12 characters)'
npm run demo
```

Open **`http://127.0.0.1:3000`**.

The demo includes 30 dataset scans and two generated PDFs across all 14 categories. Names for the Faculty and Student accounts come from the fictional sample dataset. Leena Rao is the demo staff member recorded in the generated PDFs.

| Role | Name | Login | Roll number |
| --- | --- | --- | --- |
| Admin | Demo Admin | `admin@folio.test` | |
| Faculty | Nidra Vaidya | `nidra.vaidya@folio.test` | |
| Faculty | Krish Subramanian | `krish.subramanian@folio.test` | |
| Staff | Leena Rao | `leena.rao@folio.test` | |
| Viewer | Demo Viewer | `viewer@folio.test` | |
| Student | Mekhala Samra | `mekhala.samra@folio.test` | `SYN-BT-001` |
| Student | Qadim Karan | `qadim.karan@folio.test` | `SYN-BT-002` |

New demo accounts use the password set in `DEMO_PASSWORD`. The Audit tab shows the Faculty, Staff, and Admin accounts associated with newly seeded uploads. Existing upload history is retained when upgrading a previously seeded database.

Search for `SYN-PAT-001` as Admin or Staff to show a patent application, `DOC-01-10` for a grant sanction, and `DEMO-MIN-001` or `DEMO-ACC-001` for the generated examples. Open `DOC-01-06` and `DOC-01-15` from the Admin library to show restricted review records. A student can see only their assigned published records. The demo database resets when the process stops.

### Option B: Persistent Dev Mode (Docker MongoDB + Redis)

To use the demo accounts and PDFs with `npm run dev`, start MongoDB and Redis, then run the following from the project root. The seed uses the local database and upload directory configured in `server/.env`.

```powershell
docker compose up -d mongo redis
$env:APP_ORIGIN = 'http://127.0.0.1:5173'
$env:DEMO_PASSWORD = Read-Host 'Choose a demo password (at least 12 characters)'
npm run seed:demo
npm run dev
```

Existing demo records and passwords are preserved on repeat runs. For a new login, sign in as Admin and open **Users → Add person**. Select Student and enter a roll number if applicable. Then open the document, assign that account under **Student ownership**, save, and approve an eligible document to make it visible to the student. A roll number in the PDF alone does not give a user access.

If Docker Desktop is installed for your Windows user and `docker` is missing from PowerShell's path, run Compose with the local executable from that user's terminal:

```powershell
& "$env:LOCALAPPDATA\Programs\DockerDesktop\resources\bin\docker.exe" compose up -d mongo redis
```

For a dev database without demo fixtures, use the administrator-only seed:
```powershell
docker compose up -d mongo redis
# Set ADMIN_EMAIL, ADMIN_PASSWORD (12+ chars), and APP_ORIGIN=http://127.0.0.1:5173 in server/.env
npm run seed --prefix server
npm run dev
```
Open **`http://127.0.0.1:5173`**.

### Option C: Separate Frontend & Backend Production Builds
```bash
npm run build:frontend && npm run preview:frontend
npm run build:backend && npm run start:backend
```

### Option D: Full Docker Stack
```bash
docker compose up --build -d
docker compose exec api node scripts/seed.js
```

---

## 6. Verification & Tests

```powershell
$env:RUN_SEMANTIC_TESTS = 'true'
npm test
```

Sample scanned test PDFs (`DOC-01-01.pdf` – `DOC-04-05.pdf`) are included in `sample-data/scans/`.

---

## 7. Known Limitations

- **Handwriting & heavily degraded scans:** Offline `tesseract.js` performs best on printed/typed scans; handwritten pages are routed to **Needs Review** (or can optionally use Google Cloud Vision for non-sensitive documents via `CLOUD_OCR_ENABLED=true` + `VISION_API_KEY`).
- **Date ambiguity:** Slash-delimited dates like `14/08/2025` are parsed strictly as `DD/MM/YYYY` (see [`docs/decisions.md`](docs/decisions.md)).
- **Local vs. Atlas Vector Search:** Local/demo environments compute cosine similarity over `Chunk` documents in Node.js with `accessFilter` pre-filtering; production Atlas deployments can attach Atlas Search and Vector Search indexes.

