# Environment settings

Copy `server/.env.example` and `client/.env.example` to the corresponding local `.env` files on a fresh checkout. Git ignores the local files. Commit only the templates.

## Fill in server/.env

| Variable | What to enter |
| --- | --- |
| VISION_API_KEY | Optional Google Cloud Vision API key; leave blank for offline-only OCR |
| CLOUD_OCR_ENABLED | Set true only when enabling Google Vision with a configured key |
| MONGO_URI | Your MongoDB connection string for persistent mode; current value uses local MongoDB |
| REDIS_URL | Your Redis connection URL for persistent mode; current value uses local Redis |
| ADMIN_EMAIL | Your chosen administrator email for the seed command |
| ADMIN_PASSWORD | Your own password, at least 12 characters, for initial administrator creation |
| DEMO_PASSWORD | Your own temporary demo password, at least 12 characters, only if using demo mode |
| DEMO_EMAIL_DOMAIN | Domain for the demo accounts; defaults to folio.test |
| PORT / HOST | Backend listening port and address |
| APP_ORIGIN | Exact browser origin, no trailing slash: http://localhost:3000 for built/demo UI, http://localhost:5173 for Vite development; use your HTTPS URL when deployed |
| UPLOAD_DIR | Persistent upload storage path, relative to server/ or absolute |
| TESSDATA_PATH | Directory containing downloaded English Tesseract language data |
| EMBEDDING_MODEL | Local embedding model ID; default in the file is Xenova/all-MiniLM-L6-v2 |
| EMBEDDING_CACHE_DIR | Downloaded embedding model cache path |
| DEMO_DATA_DIR / DEMO_HOST | Synthetic demo files directory and loopback listening address |

No Groq key is used. Tesseract and local embeddings require no API keys. Keep API keys in server/.env, never in client/.env or variables beginning VITE_. Session tokens are generated per login; there is no JWT secret to fill in.

## Run

For a demo, set `DEMO_PASSWORD` and match `APP_ORIGIN` to the browser URL and backend port. Run `npm run demo` from the repository root to start a temporary MongoDB and an in-process queue. The [README lists the demo accounts](../README.md#option-a-demo-mode-temporary-database).

For persistent development, start MongoDB and Redis and set `APP_ORIGIN` to your Vite URL. Run `npm run seed:demo` for the named demo accounts and PDFs, or configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` and run `npm run seed --prefix server` to create the initial administrator. Run `npm run dev` from the root to launch the API, worker, and frontend together.

For a built persistent frontend use `npm run build`, `npm start`, and `npm run worker --prefix server`; set APP_ORIGIN to the backend's browser URL.

Download assets with `npm run ocr:download --prefix server` and `npm run model:download --prefix server`.

For Docker run `docker compose --env-file server/.env up --build -d`. Containers read server/.env; container-internal MongoDB/Redis URLs, bind address and mounted paths override local host paths by design. Set APP_ORIGIN to the browser URL. Use `docker compose --env-file server/.env exec api npm run seed` after filling the admin fields. Public deployment also needs HTTPS and NODE_ENV=production.

## Frontend development

client/.env contains DEV_PORT and optional API_PROXY_TARGET. If API_PROXY_TARGET is blank, Vite derives its proxy from HOST and PORT in server/.env. Vite reads these on its Node server only; backend environment values are never injected into browser JavaScript. If binding the API to 0.0.0.0 or ::, set API_PROXY_TARGET to a reachable loopback URL such as http://127.0.0.1:3000. The browser calls same-origin /api paths in development and deployment.

Restart API, worker and Vite after editing environment files. On a new Git checkout, copy each .env.example to .env before running. Docker build downloads default models; changing EMBEDDING_MODEL requires downloading that model into the runtime cache.
