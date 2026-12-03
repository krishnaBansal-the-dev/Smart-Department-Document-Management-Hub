# 2-Person Equal Split (Full-Stack) & New Git Repo Guide

## 1. Equal 2-Person Ownership Split (Backend + Frontend Each)

Both team members own a balanced slice of **both** the backend (`server/`) and frontend (`client/`), plus shared tests and documentation.

### Person A — Auth, RBAC, Documents, Versions & Immutable Audit
- **Backend (`server/src/`):**
  - `config/` (`categories.js`, `permissions.js`, `db.js`, `env.js`)
  - `models/` (`User.js`, `Session.js`, `Document.js`, `Version.js`, `AuditLog.js`)
  - `middleware/` (`authenticate.js`, `authorize.js`, `rateLimit.js`)
  - `services/` (`accessFilter.js`, `auditService.js`, `documentService.js`, `userService.js`, `versionService.js`)
  - `routes/` (`auth.js`, `users.js`, `documents.js`, `versions.js`, `audit.js`, `workspace.js`, `health.js`)
  - `utils/` (`hash.js`, `csv.js`, `errors.js`)
- **Frontend (`client/src/`):**
  - Core shell & routing: `App.jsx`, `AuthContext.jsx`, `api.js`, `styles.css`, `components/Navbar.jsx`, `components/UI.jsx`
  - Pages & viewer: `pages/Login.jsx` (Stitch 3D hero + role pills), `pages/Dashboard.jsx`, `pages/Documents.jsx`, `pages/StudentHome.jsx`, `pages/Viewer.jsx`, `components/ScanViewer.jsx`, `components/VersionTimeline.jsx`, `pages/Archive.jsx`, `pages/AuditLog.jsx`, `pages/Users.jsx`, `pages/Account.jsx`
- **Tests owned:** `server/tests/api.test.js`, `server/tests/policy.test.js` (RBAC, student isolation, CSRF, audit hash chain, PII redaction)

---

### Person B — OCR Pipeline, Classification, Search, Queue & Connections Graph
- **Backend (`server/src/` & `server/worker/`):**
  - `pipeline/` (`index.js`, `readPdf.js`, `preprocess.js`, `ocr.js`, `visionOcr.js`, `classify.js`, `extract.js`, `dates.js`, `chunk.js`, `embed.js`)
  - `rules/` (`categoryKeywords.js`)
  - `models/` (`Chunk.js`, `Link.js`)
  - `middleware/` (`upload.js`)
  - `queue/` (`queues.js`, `events.js`) and `worker/index.js`
  - `services/` (`storageService.js`, `jobService.js`, `searchService.js`, `linkService.js`)
  - `routes/` (`uploads.js`, `jobs.js`, `search.js`, `review.js`, `links.js`)
  - `scripts/` (`demo.js`, `seed.js`, `downloadModel.js`, `fetchOcrAssets.js`)
- **Frontend (`client/src/`):**
  - Build & hooks: `client/vite.config.js`, `hooks/useResource.js`
  - Pages & graph: `pages/Upload.jsx` (batch drag-and-drop + SSE progress), `pages/Search.jsx` (Keyword / Meaning / Hybrid + CSV export), `pages/ReviewQueue.jsx`, `pages/Graph.jsx` (`@xyflow/react`), `components/RelatedDocuments.jsx`
- **Tests & Sample Data owned:** `server/tests/workflows.test.js`, `sample-data/scans/` (50 Drive test PDFs)

---

### Shared Responsibilities
- **DevOps & Docs:** `package.json`, `docker-compose.yml`, `server/Dockerfile`, `docs/decisions.md`, `README.md`
- **Demo Checklist Ownership:**
  - Person A demos **Student Privacy Test** (#3) & **Version + Admin Delete + Audit** (#4)
  - Person B demos **Batch Scan Upload + Auto-Sort** (#1) & **Flexible Date & Hybrid Search** (#2)

---

## 2. How to Push to a New Git Repository

Make sure `server/.env` and `server/data/` are **not** tracked (already listed in `.gitignore`).

```powershell
# 1. Stage and commit all current changes
git status
git add .
git commit -m "Complete Folio Stitch UI, OCR pipeline, classification, and Docker setup"

# 2. Point origin to your new repository (replace <NEW_REPO_URL>)
git remote remove origin
git remote add origin <NEW_REPO_URL>

# 3. Push main branch to the new repository
git branch -M main
git push -u origin main
```

### Recommended Branch Workflow for Two Developers
- **Person A:** `git checkout -b feat/rbac-viewer-audit`
- **Person B:** `git checkout -b feat/ocr-search-graph`
- Open Pull Requests into `main` and run `npm test` + `npm run build` before merging.

