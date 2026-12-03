# Folio â€” Smart Department Document Hub

Integrated React frontend and Express backend. Source retains the server/src routes, models, services, middleware, pipeline, rules, queue, config and utils folders. The frontend follows the supplied cream/forest design.

See [environment setup](docs/environment-setup.md) for every setting and which credentials to fill. Copy server/.env.example and client/.env.example to their respective .env files on a fresh checkout.

## Fast local preview

Use Node 22 or newer. In a terminal opened in this repository:

```powershell
npm ci
npm ci --prefix server
npm ci --prefix client
npm run ocr:download --prefix server
npm run model:download --prefix server
npm run demo
```

Before running, fill DEMO_PASSWORD (12+ characters) in server/.env. Open the configured APP_ORIGIN and keep the terminal running. The demo starts a temporary MongoDB and an in-process OCR queue, so no separate MongoDB or Redis installation is needed. The first run downloads a MongoDB binary. Accounts: admin@folio.test, staff@folio.test, faculty@folio.test, viewer@folio.test and student@folio.test. All use your DEMO_PASSWORD setting; the domain is configurable with DEMO_EMAIL_DOMAIN. These are synthetic demo accounts, never production accounts. The demo database resets at restart. Use the persistent setup below for actual work.

If an assistant-launched preview is unreachable, run this command in your own VS Code terminal. A running process in an isolated execution environment does not establish browser access. `npm run demo` builds the frontend before starting the API. `npm start` alone requires a configured database and an existing frontend build.

## Persistent development

Start MongoDB and Redis locally. Copy server/.env.example to server/.env, configure your own values and create the first admin with ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters), then run `npm run seed --prefix server`. Keep APP_ORIGIN=http://localhost:5173 for Vite development.

Run `npm run dev` for the API with nodemon and the frontend with Vite. In another terminal run `npm run dev:worker`. Open http://localhost:5173. For a built frontend, set APP_ORIGIN=http://localhost:3000, run `npm run build`, then `npm start`, plus the worker. Cookie sessions and CSRF headers are handled by the frontend. Cookie-parser is installed in the backend. Use `npm run format` and `npm run format:check` for Prettier.

## Features and screens

| Screen | Implemented behavior |
| --- | --- |
| Login / account | Cookie sessions, logout, password change |
| Dashboard / documents | Role-filtered metrics, document lists and 14 categories |
| Student home | Only the student's verified, assigned permitted documents |
| Upload | Batch PDF/image uploads, duplicates, real OCR progress with SSE and polling fallback |
| Review / document viewer | PDF/image/TIFF pages, zoom, rotation, OCR text/confidence, editable extracted fields, student assignment and approval |
| Version history | Upload versions, inspect historical files, retry failed OCR, Admin version deletion |
| Search | Keyword, local semantic and hybrid search, date/category filters, highlights, pagination and CSV |
| Relationships | Permission-filtered graph and manual/automatic reference links |
| Archive | Archive and restore to review; Admin permanent deletion retains audit |
| Audit | Actor/actions, field changes, CSV and SHA-256 chain verification |
| Users | Admin creates accounts, changes roles and disables/enables accounts |

Offline OCR uses Tesseract. Digital PDF text is extracted directly; scanned pages use native canvas rendering and Tesseract. Poppler is not required. Semantic embeddings use a local MiniLM model and cosine similarity. Download models once before offline use. There is no Groq integration.

Optional online OCR uses Google Cloud Vision: set CLOUD_OCR_ENABLED=true for the API and VISION_API_KEY on the worker. Admin approval is required for non-sensitive inactive versions. PNG/JPEG/WebP use cloud OCR; PDF/TIFF use local processing. Cloud processing sends the selected image to Google. Keep keys in environment variables, never Git.

## Docker and deployment

`docker compose --env-file server/.env up --build -d` builds both the frontend and backend and starts persistent MongoDB, Redis, API and worker. Open http://localhost:3000. Seed your own admin with `docker compose --env-file server/.env exec api npm run seed` after filling ADMIN_EMAIL and ADMIN_PASSWORD. Docker builds download OCR and embedding models. The first build needs network access.

For a public deployment, use HTTPS at a same-origin reverse proxy, set NODE_ENV=production and APP_ORIGIN to the HTTPS URL, keep database/Redis private with authentication, back up MongoDB and uploads, and use your platform's secret manager. The supplied Compose is a local persistent deployment, not a completed public production deployment. Docker and public hosting have not been verified in this environment.

## Verification and limits

`npm test` runs authorization, session/CSRF, OCR/review/version/search, deletion and audit tests. Set RUN_SEMANTIC_TESTS=true to include real local embedding tests after model download. `npm run build` checks the frontend production build.

Search scans authorized records and is intended for a small department/demo dataset; indexed vector/text search is needed at larger scale. All OCR results require human review. Name extraction is label-based and handwriting quality varies. Audit is append-only through the application and detects changes against its chain; a database administrator could rewrite the chain. Storage/database/audit changes are not a single transaction. Cloud OCR requires a real key and remains unverified without one.

## Git contents

Commit client/src, client/public if present, client/index.html, client/package.json and lockfile, client/vite.config.js, server/src, server/worker, server/scripts, server/tests, server/package.json and lockfile, server/.env.example, server/Dockerfile, root package files, docker-compose.yml, .dockerignore, .gitignore, Prettier config and docs. Exclude node_modules, .env, downloaded models, uploads, runtime data and build outputs. No commit or push is performed automatically.
