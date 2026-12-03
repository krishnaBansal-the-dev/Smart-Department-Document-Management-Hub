# Environment settings

The actual local files server/.env and client/.env are created and ignored by Git. Commit only their .env.example templates. No API keys or passwords were generated or inserted.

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
| DEMO_EMAIL_DOMAIN | Domain for the five synthetic demo accounts; currently folio.test |
| PORT / HOST | Backend listening port and address |
| APP_ORIGIN | Exact browser origin, no trailing slash: http://localhost:3000 for built/demo UI, http://localhost:5173 for Vite development; use your HTTPS URL when deployed |
| UPLOAD_DIR | Persistent upload storage path, relative to server/ or absolute |
| TESSDATA_PATH | Directory containing downloaded English Tesseract language data |
| EMBEDDING_MODEL | Local embedding model ID; default in the file is Xenova/all-MiniLM-L6-v2 |
| EMBEDDING_CACHE_DIR | Downloaded embedding model cache path |
| DEMO_DATA_DIR / DEMO_HOST | Synthetic demo files directory and loopback listening address |

No Groq key is used. Tesseract and local embeddings require no API keys. Keep API keys in server/.env, never in client/.env or variables beginning VITE_. Session tokens are generated per login; there is no JWT secret to fill in.

## Run

For a demo, fill DEMO_PASSWORD, keep APP_ORIGIN matched to PORT, and run `npm run demo` from the repository root. Demo mode intentionally starts a temporary MongoDB and in-process queue. It does not connect to your persistent MONGO_URI. Account emails are admin@<DEMO_EMAIL_DOMAIN>, staff@<DEMO_EMAIL_DOMAIN>, faculty@<DEMO_EMAIL_DOMAIN>, viewer@<DEMO_EMAIL_DOMAIN> and student@<DEMO_EMAIL_DOMAIN>. Passwords are no longer printed in logs.

For persistent development, start MongoDB/Redis, fill their connections and ADMIN_EMAIL/ADMIN_PASSWORD, run `npm run seed --prefix server`, set APP_ORIGIN to your Vite URL, then run `npm run dev` and `npm run dev:worker` in separate terminals. Seeding creates the administrator only if absent; it does not reset existing accounts.

For a built persistent frontend use `npm run build`, `npm start`, and `npm run worker --prefix server`; set APP_ORIGIN to the backend's browser URL.

Download assets with `npm run ocr:download --prefix server` and `npm run model:download --prefix server`.

For Docker run `docker compose --env-file server/.env up --build -d`. Containers read server/.env; container-internal MongoDB/Redis URLs, bind address and mounted paths override local host paths by design. Set APP_ORIGIN to the browser URL. Use `docker compose --env-file server/.env exec api npm run seed` after filling the admin fields. Public deployment also needs HTTPS and NODE_ENV=production.

## Frontend development

client/.env contains DEV_PORT and optional API_PROXY_TARGET. If API_PROXY_TARGET is blank, Vite derives its proxy from HOST and PORT in server/.env. Vite reads these on its Node server only; backend environment values are never injected into browser JavaScript. If binding the API to 0.0.0.0 or ::, set API_PROXY_TARGET to a reachable loopback URL such as http://127.0.0.1:3000. The browser calls same-origin /api paths in development and deployment.

Restart API, worker and Vite after editing environment files. On a new Git checkout, copy each .env.example to .env before running. Docker build downloads default models; changing EMBEDDING_MODEL requires downloading that model into the runtime cache.
