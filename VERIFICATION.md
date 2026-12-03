# Verification

The frontend production build and backend entry-point checks passed. The backend test run reported 11 passes with `RUN_SEMANTIC_TESTS=true`. It used a copy of the tracked files, an isolated MongoDB instance, and cached dependencies and OCR/model assets.

The workflow test exercises local Tesseract OCR, embedding search, document review, version history, role-based access, CSV export, and audit integrity. Additional tests cover CSRF, date validation, roll numbers, patent references, and redaction.

Public deployment, Google Vision OCR, and browser-based end-to-end checks were outside this verification run. See the [README](README.md) for setup and the test command.
