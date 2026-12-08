# LUNOO — API Integration & Security Audit

## 1. Existing Database Schema (`lunoo.db`)

| Table | Columns | Notes |
|---|---|---|
| `users` | `id`, `role`, `nom_parent`, `nom_enfant`, `email` (UNIQUE), `password_hash`, `date_creation` | `role` defaults to `'parent'` |
| `lessons` | `id`, `niveau`, `titre`, `texte`, `image_url`, `q_question`, `q_choix1`, `q_choix2`, `q_reponse` | Seeded with 1 Arabic lesson |
| `sessions` | `id`, `nom_eleve`, `matricule`, `titre_lecon`, `temps_secondes`, `blinks`, `distractions`, `heatmap_json`, `date_session` | Stores reading session KPIs & word hesitation map |
| `settings` | `nom_eleve` (PK), `seuil_yeux`, `tolerance_dist` | Eye-tracking calibration thresholds |

### Added Tables (Backend Enhancements)
- `difficult_words`: `id`, `nom_eleve`, `matricule`, `mot`, `titre_lecon`, `date_enregistrement` (fixes missing `enregistrerMotDifficile` call in `app.js`).
- `gamification`: `nom_eleve` (PK), `xp`, `coins`, `hearts`, `unlocked_skins` (JSON), `active_skin`, `updated_at`.

---

## 2. Existing Endpoints & Identified Issues

| Endpoint | Method | Legacy Issue / Risk | Resolution |
|---|---|---|---|
| `/api/users` | `GET` | **CRITICAL**: Exposed `password_hash` and hardcoded `admin`/`1234`, `Enfant`/`1234` publicly | Restricted to `admin`/`teacher` roles, removed `password_hash` from response |
| `/api/register` | `POST` | No role validation, no session cookie, no input validation | Added Pydantic validation, `role` allowlist (`parent`, `child`, `teacher`), `HttpOnly` session cookie |
| `/api/auth/login` | `POST` | **MISSING**: Auth was done client-side in `checkAdmin()` | Added server-side `bcrypt` verification + `HttpOnly` HMAC-signed cookie `lunoo_session` |
| `/api/auth/logout` | `POST` | **MISSING** | Clears `lunoo_session` cookie |
| `/api/auth/me` | `GET` | **MISSING** | Validates cookie and returns current user profile |
| `/api/lessons` | `GET` | Returns `image_url`, frontend read `l.imageUrl` | Fixed frontend types/mapping to use `image_url` |
| `/api/lessons` | `POST` | Unprotected route | Protected: `teacher` / `admin` only |
| `/api/lessons/{id}` | `PUT`/`DELETE` | **MISSING** full edit/delete for Teacher portal | Added `PUT` and `DELETE` endpoints (`teacher`/`admin` only) |
| `/api/lessons/all` | `GET` | Returned array-of-arrays for legacy GAS table | Protected (`teacher`/`admin`), kept structured JSON option |
| `/api/lessons/update_text` | `POST` | Unprotected route | Protected (`teacher`/`admin`) |
| `/api/sessions` | `POST` | Unprotected | Protected (authenticated users) |
| `/api/sessions/{nom}` | `GET` | Unprotected | Protected (authenticated users) |
| `/api/difficult-words` | `POST`/`GET` | **MISSING**: Called by `app.js` via `bridge.js` but fell through to `"OK"` | Implemented table and endpoints |
| `/api/gamification/{nom}` | `GET`/`POST` | **MISSING**: Gamification only stored in `localStorage` | Implemented persistence in SQLite |
| `/api/tts` | `POST` | Working (`edge-tts` + `gTTS` fallback) | Preserved as-is |
| `/api/gemini/story` | `POST` | Working (`gemini-2.5-flash`) | Preserved + optional `lang`/`level` parameters |
| `/api/gemini/evaluate` | `POST` | Working (`gemini-2.5-flash`) | Preserved |
| `/api/gemini/bilan` | `POST` | Working (`gemini-2.5-flash`) | Preserved |
| `/api/ocr/handwriting` | `POST` | **MISSING** | Added multimodal Gemini Vision OCR endpoint (returns HTTP 503 if `GEMINI_API_KEY` is not set; never fakes results) |

---

## 3. Frontend Bugs Fixed in Migration
1. `l.imageUrl` vs `l.image_url` mismatch in lesson rendering.
2. `enregistrerMotDifficile` missing backend & bridge implementation.
3. Redundant legacy MediaPipe scripts (`camera_utils`, `control_utils`, `face_mesh`) removed in favor of `@mediapipe/tasks-vision`.
4. Client-side `checkAdmin()` password comparison replaced with backend `HttpOnly` cookie auth.
5. XSS via `innerHTML` eliminated by React JSX escaping.
6. Mixed FR/AR/EN strings unified with `i18next` (FR LTR / AR RTL).
7. Broken `dummyimage.com` placeholders replaced with custom SVG/brand assets.
