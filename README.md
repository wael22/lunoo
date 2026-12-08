# LUNOO — Plateforme d'accompagnement à la lecture

Application éducative moderne (FastAPI + SQLite + React + TypeScript + Tailwind CSS) conçue pour les enfants dyslexiques ou ayant des troubles de l'attention, avec support bilingue **Français (LTR)** et **Arabe (RTL)**.

## Architecture
- **Backend (`main.py`, `database.py`)** : FastAPI, SQLite (`lunoo.db`), authentification par cookie `HttpOnly` signé HMAC-SHA256 + `bcrypt`, Edge-TTS / gTTS, Gemini (`gemini-2.5-flash`) pour génération d'histoires, évaluation orale, bilan et OCR manuscrit.
- **Frontend (`frontend/`)** : React 19, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Axios, Zustand, i18next, Recharts, MediaPipe `FaceLandmarker`.

## Installation & Développement

### 1. Backend FastAPI
```bash
cp .env.example .env
# Renseignez GEMINI_API_KEY et SECRET_KEY dans .env
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 2. Frontend React
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

## Build de Production (servi par FastAPI)
```bash
cd frontend
npm run build
```
Une fois `frontend/dist` généré, FastAPI sert automatiquement l'application React sur `http://localhost:8000`.

## Tests
```bash
cd frontend
npx vitest run
```

## Comptes de démonstration (créés au premier démarrage de `init_db`)
- **Admin** : `admin@lunoo.local` / `admin1234`
- **Enseignant** : `teacher@lunoo.local` / `teacher1234`
- **Parent** : `parent@lunoo.local` / `parent1234`
- **Enfant** : `enfant@lunoo.local` / `enfant1234`

> Voir aussi [API Integration & Security Audit](docs/API_INTEGRATION_AUDIT.md).
