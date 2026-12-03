# Architecture & Design Decisions

## 1. Date Ambiguity (`DD/MM/YYYY` Indian Convention)
- All slash-delimited dates such as `14/08/2025` are parsed strictly as **`DD/MM/YYYY`** (14 August 2025) and normalized to ISO-8601 **`YYYY-MM-DD`** (`2025-08-14`).
- Impossible calendar dates (e.g., `31/02/2025` or `14/13/2025`) are rejected.
- Month-year search queries such as `August 2025` are matched against normalized `YYYY-MM` prefixes.

## 2. Sensitive Categories & External AI (`allowExternalAI = false`)
- Categories marked `sensitive: true` in `server/src/config/categories.js` (`ufm` and `faculty-evaluation`) **never** leave the local worker.
- Cloud Vision OCR (`server/src/pipeline/visionOcr.js`) is explicitly blocked for sensitive categories both at request time (`POST /api/documents/:id/cloud-ocr/:versionId`) and inside the worker pipeline (`server/src/pipeline/index.js`).
- By default, all OCR (`tesseract.js`), image preprocessing (`sharp`), classification, entity extraction, and embeddings (`Xenova/all-MiniLM-L6-v2`) run 100% offline.

## 3. Database & Queue Modes (Atlas vs. Offline Local)
- Persistent mode connects to `MONGO_URI` (MongoDB Atlas or local MongoDB) and `REDIS_URL` (BullMQ + Redis for background OCR/embedding jobs, retries, SSE progress, and rate limiting).
- Demo/offline mode (`npm run demo --prefix server`) uses `mongodb-memory-server` and `IN_PROCESS_JOBS=true` so the full stack can be demonstrated with zero external network dependencies.

## 4. Server-Side RBAC & Chunk Access Pre-Filtering
- All role filters are centralized in `server/src/services/accessFilter.js` (`canRead`, `canEdit`, `filterFor`).
- Vector chunks (`Chunk` model) store copied access fields (`categoryId`, `studentVisible`, `status`, `isCurrent`, `studentIds`) and are kept in sync whenever a document is re-categorized, approved, archived, or restored.
- Aadhaar and phone numbers are masked for `Student` and `Viewer` roles on text/snippet responses.

