import os
import io
import hmac
import time
import json
import base64
import hashlib
import secrets
from typing import Optional
from fastapi import FastAPI, Request, Response, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field
from passlib.context import CryptContext
from dotenv import load_dotenv
from google import genai
from google.genai import types
from gtts import gTTS
import edge_tts

from database import init_db, get_db

load_dotenv(override=True)
init_db()

app = FastAPI(title="LUNOO API")

cors_origins_raw = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000")
cors_origins = [o.strip() for o in cors_origins_raw.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

SECRET_KEY = os.getenv("SECRET_KEY", "")
if not SECRET_KEY or "CHANGEZ" in SECRET_KEY:
    SECRET_KEY = "lunoo-dev-secret-change-in-production"

SESSION_COOKIE_NAME = "lunoo_session"
SESSION_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 days

gemini_key = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-flash-latest")
client = (
    genai.Client(api_key=gemini_key, http_options={"api_version": "v1beta"})
    if gemini_key and "COLLER" not in gemini_key and "VOTRE_CLE" not in gemini_key
    else None
)

FRONTEND_DIST = os.path.join(os.path.dirname(__file__), "frontend", "dist")
if os.path.isdir(os.path.join(FRONTEND_DIST, "assets")):
    app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND_DIST, "assets")), name="frontend_assets")

app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")


# --- SESSION TOKEN HELPERS ---
def _sign_token(payload: dict) -> str:
    payload_copy = {**payload, "exp": int(time.time()) + SESSION_TTL_SECONDS}
    raw = json.dumps(payload_copy, separators=(",", ":")).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("utf-8").rstrip("=")
    sig = hmac.new(SECRET_KEY.encode("utf-8"), b64.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def _verify_token(token: str) -> Optional[dict]:
    try:
        b64, sig = token.split(".", 1)
        expected = hmac.new(SECRET_KEY.encode("utf-8"), b64.encode("utf-8"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            return None
        padded = b64 + "=" * (-len(b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded.encode("utf-8")).decode("utf-8"))
        if payload.get("exp", 0) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def _user_public(row) -> dict:
    return {
        "id": row["id"],
        "role": row["role"],
        "nom_parent": row["nom_parent"] or "",
        "nom_enfant": row["nom_enfant"] or "",
        "email": row["email"],
        "is_active": row["is_active"] if "is_active" in row.keys() else 1,
    }


def _set_session_cookie(response: Response, user: dict):
    token = _sign_token({"uid": user["id"], "role": user["role"], "email": user["email"]})
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=os.getenv("COOKIE_SECURE", "false").lower() == "true",
        max_age=SESSION_TTL_SECONDS,
        path="/",
    )


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get(SESSION_COOKIE_NAME)
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    payload = _verify_token(token)
    if not payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired or invalid")
    conn = get_db()
    row = conn.execute("SELECT id, role, nom_parent, nom_enfant, email FROM users WHERE id = ?", (payload["uid"],)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return _user_public(row)


def require_roles(*allowed_roles: str):
    async def _guard(user: dict = Depends(get_current_user)) -> dict:
        if user["role"] not in allowed_roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
        return user
    return _guard


# --- SCHEMAS ---
class LoginPayload(BaseModel):
    identifier: str = Field(..., min_length=1)
    password: str = Field(..., min_length=1)


class RegisterPayload(BaseModel):
    parent: str = Field("", max_length=120)
    enfant: str = Field(..., min_length=1, max_length=120)
    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=4, max_length=128)
    role: str = Field("parent")


class LessonPayload(BaseModel):
    niveau: str = "1"
    titre: str = Field(..., min_length=1)
    texte: str = Field(..., min_length=1)
    image_url: str = ""
    q_question: str = ""
    q_choix1: str = ""
    q_choix2: str = ""
    q_reponse: str = ""


class OcrPayload(BaseModel):
    image_base64: str = Field(..., min_length=10)
    lang: str = "ar"


# --- AUTHENTICATION ---
@app.post("/api/auth/login")
async def login(payload: LoginPayload, response: Response):
    conn = get_db()
    ident = payload.identifier.strip()
    row = conn.execute(
        "SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR LOWER(nom_enfant) = LOWER(?)",
        (ident, ident),
    ).fetchone()
    conn.close()
    if not row or not pwd_context.verify(payload.password, row["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Identifiants invalides")
    if not row["is_active"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Compte désactivé")
    user = _user_public(row)
    _set_session_cookie(response, user)
    return {"status": "SUCCESS", "user": user}


@app.post("/api/auth/register")
@app.post("/api/register")
async def register(payload: RegisterPayload, response: Response):
    allowed_self_roles = {"parent", "child", "teacher", "aesh"}
    role = payload.role if payload.role in allowed_self_roles else "parent"
    conn = get_db()
    cursor = conn.cursor()
    hashed_pw = pwd_context.hash(payload.password)
    try:
        cursor.execute(
            "INSERT INTO users (role, nom_parent, nom_enfant, email, password_hash) VALUES (?, ?, ?, ?, ?)",
            (role, payload.parent.strip(), payload.enfant.strip(), payload.email.strip().lower(), hashed_pw),
        )
        conn.commit()
        user_id = cursor.lastrowid
        row = conn.execute("SELECT id, role, nom_parent, nom_enfant, email FROM users WHERE id = ?", (user_id,)).fetchone()
        user = _user_public(row)
        _set_session_cookie(response, user)
        return {"status": "SUCCESS", "user": user}
    except Exception:
        return {"status": "EMAIL_EXISTS"}
    finally:
        conn.close()


@app.post("/api/auth/logout")
async def logout(response: Response):
    response.delete_cookie(SESSION_COOKIE_NAME, path="/")
    return {"status": "OK"}


@app.get("/api/auth/me")
async def auth_me(request: Request):
    try:
        user = await get_current_user(request)
        return {"user": user}
    except HTTPException:
        return {"user": None}


@app.get("/api/users")
async def get_users(user: dict = Depends(require_roles("admin", "teacher"))):
    conn = get_db()
    rows = [
        {
            "id": r["id"],
            "role": r["role"],
            "nom_parent": r["nom_parent"],
            "nom_enfant": r["nom_enfant"],
            "email": r["email"],
            "is_active": r["is_active"] if "is_active" in r.keys() else 1,
            "date_creation": r["date_creation"],
        }
        for r in conn.execute("SELECT * FROM users ORDER BY id DESC")
    ]
    conn.close()
    return rows


# --- ADMIN: ACCOUNT MANAGEMENT ---
class AdminUserPayload(BaseModel):
    nom_parent: str = ""
    nom_enfant: str = ""
    email: str = Field(..., min_length=3)
    role: str = "child"
    password: str = ""
    is_active: int = 1


@app.post("/api/admin/users")
async def admin_create_user(payload: AdminUserPayload, user: dict = Depends(require_roles("admin"))):
    conn = get_db()
    pw = payload.password.strip() or "lunoo1234"
    try:
        conn.execute(
            "INSERT INTO users (role, nom_parent, nom_enfant, email, password_hash, is_active) VALUES (?, ?, ?, ?, ?, ?)",
            (payload.role, payload.nom_parent.strip(), payload.nom_enfant.strip(),
             payload.email.strip().lower(), pwd_context.hash(pw), payload.is_active),
        )
        conn.commit()
        return {"status": "SUCCESS"}
    except Exception:
        return {"status": "EMAIL_EXISTS"}
    finally:
        conn.close()


@app.put("/api/admin/users/{user_id}")
async def admin_update_user(user_id: int, payload: AdminUserPayload, user: dict = Depends(require_roles("admin"))):
    conn = get_db()
    if payload.password.strip():
        conn.execute(
            "UPDATE users SET role=?, nom_parent=?, nom_enfant=?, email=?, password_hash=?, is_active=? WHERE id=?",
            (payload.role, payload.nom_parent.strip(), payload.nom_enfant.strip(),
             payload.email.strip().lower(), pwd_context.hash(payload.password.strip()), payload.is_active, user_id),
        )
    else:
        conn.execute(
            "UPDATE users SET role=?, nom_parent=?, nom_enfant=?, email=?, is_active=? WHERE id=?",
            (payload.role, payload.nom_parent.strip(), payload.nom_enfant.strip(),
             payload.email.strip().lower(), payload.is_active, user_id),
        )
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


@app.patch("/api/admin/users/{user_id}/toggle")
async def admin_toggle_user(user_id: int, user: dict = Depends(require_roles("admin"))):
    conn = get_db()
    row = conn.execute("SELECT is_active FROM users WHERE id=?", (user_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="User not found")
    new_status = 0 if row["is_active"] else 1
    conn.execute("UPDATE users SET is_active=? WHERE id=?", (new_status, user_id))
    conn.commit()
    conn.close()
    return {"status": "SUCCESS", "is_active": new_status}


@app.delete("/api/admin/users/{user_id}")
async def admin_delete_user(user_id: int, user: dict = Depends(require_roles("admin"))):
    if user_id == user["id"]:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    conn = get_db()
    conn.execute("DELETE FROM users WHERE id=?", (user_id,))
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


@app.post("/api/admin/users/{user_id}/reset-password")
async def admin_reset_password(user_id: int, data: dict, user: dict = Depends(require_roles("admin"))):
    new_pw = data.get("password", "lunoo1234")
    conn = get_db()
    conn.execute("UPDATE users SET password_hash=? WHERE id=?", (pwd_context.hash(new_pw), user_id))
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


# --- ADMIN: AESH MANAGEMENT ---
class AdminMissionPayload(BaseModel):
    aesh_id: int
    eleve: str = Field(..., min_length=1)
    ecole: str = ""
    type_trouble: str = ""
    jour: str = ""
    heure_debut: str = ""
    heure_fin: str = ""
    statut: str = "active"


@app.get("/api/admin/aesh/users")
async def admin_list_aesh_users(user: dict = Depends(require_roles("admin"))):
    conn = get_db()
    rows = conn.execute("SELECT id, nom_parent, nom_enfant, email, is_active FROM users WHERE role='aesh' ORDER BY id DESC").fetchall()
    conn.close()
    return [dict(r) for r in rows]


@app.get("/api/admin/aesh/missions")
async def admin_list_aesh_missions(user: dict = Depends(require_roles("admin"))):
    conn = get_db()
    rows = conn.execute(
        """SELECT m.*, u.nom_enfant as aesh_name, u.email as aesh_email
           FROM aesh_missions m JOIN users u ON m.aesh_id = u.id
           ORDER BY m.id DESC"""
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


@app.post("/api/admin/aesh/missions")
async def admin_create_mission(payload: AdminMissionPayload, user: dict = Depends(require_roles("admin"))):
    conn = get_db()
    conn.execute(
        "INSERT INTO aesh_missions (aesh_id, eleve, ecole, type_trouble, jour, heure_debut, heure_fin, statut) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (payload.aesh_id, payload.eleve.strip(), payload.ecole.strip(), payload.type_trouble.strip(),
         payload.jour, payload.heure_debut, payload.heure_fin, payload.statut),
    )
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


@app.put("/api/admin/aesh/missions/{mission_id}")
async def admin_update_mission(mission_id: int, payload: AdminMissionPayload, user: dict = Depends(require_roles("admin"))):
    conn = get_db()
    conn.execute(
        "UPDATE aesh_missions SET aesh_id=?, eleve=?, ecole=?, type_trouble=?, jour=?, heure_debut=?, heure_fin=?, statut=? WHERE id=?",
        (payload.aesh_id, payload.eleve.strip(), payload.ecole.strip(), payload.type_trouble.strip(),
         payload.jour, payload.heure_debut, payload.heure_fin, payload.statut, mission_id),
    )
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


@app.delete("/api/admin/aesh/missions/{mission_id}")
async def admin_delete_mission(mission_id: int, user: dict = Depends(require_roles("admin"))):
    conn = get_db()
    conn.execute("DELETE FROM aesh_missions WHERE id=?", (mission_id,))
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


@app.get("/api/admin/aesh/candidatures")
async def admin_list_candidatures(user: dict = Depends(require_roles("admin"))):
    conn = get_db()
    rows = conn.execute(
        """SELECT c.*, u.nom_enfant as aesh_name, u.email as aesh_email
           FROM aesh_candidatures c JOIN users u ON c.aesh_id = u.id
           ORDER BY c.date_mise_a_jour DESC"""
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


@app.patch("/api/admin/aesh/candidatures/{aesh_id}")
async def admin_update_candidature(aesh_id: int, data: dict, user: dict = Depends(require_roles("admin"))):
    new_statut = data.get("statut", "")
    if new_statut not in ("nouvelle", "en_cours", "validee"):
        raise HTTPException(status_code=400, detail="Invalid status")
    conn = get_db()
    conn.execute(
        "UPDATE aesh_candidatures SET statut=?, date_mise_a_jour=CURRENT_TIMESTAMP WHERE aesh_id=?",
        (new_statut, aesh_id),
    )
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


# --- CLASSES (Teacher) ---
class ClassPayload(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)


@app.get("/api/classes")
async def get_classes(user: dict = Depends(get_current_user)):
    conn = get_db()
    if user["role"] == "admin":
        rows = conn.execute("SELECT * FROM classes ORDER BY created_at DESC").fetchall()
    elif user["role"] == "teacher":
        rows = conn.execute("SELECT * FROM classes WHERE teacher_id=? ORDER BY created_at DESC", (user["id"],)).fetchall()
    else:
        rows = conn.execute(
            "SELECT c.* FROM classes c JOIN class_members cm ON c.id=cm.class_id WHERE cm.student_id=?",
            (user["id"],)
        ).fetchall()
    result = []
    for r in rows:
        members = conn.execute(
            """SELECT u.id, u.nom_enfant, u.email FROM class_members cm
               JOIN users u ON cm.student_id=u.id WHERE cm.class_id=?""", (r["id"],)
        ).fetchall()
        result.append({
            "id": r["id"], "teacher_id": r["teacher_id"], "name": r["name"],
            "invite_code": r["invite_code"], "created_at": r["created_at"],
            "members": [{"id": m["id"], "nom_enfant": m["nom_enfant"], "email": m["email"]} for m in members],
        })
    conn.close()
    return result


@app.post("/api/classes")
async def create_class(payload: ClassPayload, user: dict = Depends(require_roles("admin", "teacher"))):
    conn = get_db()
    code = secrets.token_urlsafe(6).upper()[:8]
    conn.execute(
        "INSERT INTO classes (teacher_id, name, invite_code) VALUES (?, ?, ?)",
        (user["id"], payload.name.strip(), code),
    )
    conn.commit()
    conn.close()
    return {"status": "SUCCESS", "invite_code": code}


@app.delete("/api/classes/{class_id}")
async def delete_class(class_id: int, user: dict = Depends(require_roles("admin", "teacher"))):
    conn = get_db()
    conn.execute("DELETE FROM class_members WHERE class_id=?", (class_id,))
    conn.execute("DELETE FROM classes WHERE id=?", (class_id,))
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


@app.post("/api/classes/{class_id}/add-student")
async def add_student_to_class(class_id: int, data: dict, user: dict = Depends(require_roles("admin", "teacher"))):
    email = data.get("email", "").strip().lower()
    conn = get_db()
    student = conn.execute("SELECT id FROM users WHERE LOWER(email)=? AND role='child'", (email,)).fetchone()
    if not student:
        conn.close()
        raise HTTPException(status_code=404, detail="Student not found")
    try:
        conn.execute("INSERT INTO class_members (class_id, student_id) VALUES (?, ?)", (class_id, student["id"]))
        conn.commit()
    except Exception:
        pass
    conn.close()
    return {"status": "SUCCESS"}


@app.delete("/api/classes/{class_id}/students/{student_id}")
async def remove_student_from_class(class_id: int, student_id: int, user: dict = Depends(require_roles("admin", "teacher"))):
    conn = get_db()
    conn.execute("DELETE FROM class_members WHERE class_id=? AND student_id=?", (class_id, student_id))
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


@app.post("/api/classes/join")
async def join_class_by_code(data: dict, user: dict = Depends(get_current_user)):
    code = data.get("code", "").strip().upper()
    conn = get_db()
    cls = conn.execute("SELECT id FROM classes WHERE invite_code=?", (code,)).fetchone()
    if not cls:
        conn.close()
        raise HTTPException(status_code=404, detail="Class not found")
    try:
        conn.execute("INSERT INTO class_members (class_id, student_id) VALUES (?, ?)", (cls["id"], user["id"]))
        conn.commit()
    except Exception:
        pass
    conn.close()
    return {"status": "SUCCESS"}


# --- FOLLOW REQUESTS (Parent ↔ Child, Teacher ↔ Child) ---
@app.get("/api/follow-requests")
async def get_follow_requests(user: dict = Depends(get_current_user)):
    conn = get_db()
    sent = [
        {"id": r["id"], "to_user_id": r["to_user_id"], "relation_type": r["relation_type"],
         "status": r["status"], "created_at": r["created_at"],
         "to_name": conn.execute("SELECT nom_enfant FROM users WHERE id=?", (r["to_user_id"],)).fetchone()["nom_enfant"]}
        for r in conn.execute("SELECT * FROM follow_requests WHERE from_user_id=? ORDER BY created_at DESC", (user["id"],))
    ]
    received = [
        {"id": r["id"], "from_user_id": r["from_user_id"], "relation_type": r["relation_type"],
         "status": r["status"], "created_at": r["created_at"],
         "from_name": (lambda u: u["nom_parent"] or u["nom_enfant"])(conn.execute("SELECT nom_parent, nom_enfant FROM users WHERE id=?", (r["from_user_id"],)).fetchone()),
         "from_role": conn.execute("SELECT role FROM users WHERE id=?", (r["from_user_id"],)).fetchone()["role"]}
        for r in conn.execute("SELECT * FROM follow_requests WHERE to_user_id=? ORDER BY created_at DESC", (user["id"],))
    ]
    conn.close()
    return {"sent": sent, "received": received}


@app.post("/api/follow-requests")
async def send_follow_request(data: dict, user: dict = Depends(get_current_user)):
    email = data.get("email", "").strip().lower()
    relation_map = {"parent": "parent", "teacher": "teacher", "aesh": "aesh"}
    relation = relation_map.get(user["role"], "teacher")
    conn = get_db()
    target = conn.execute("SELECT id, role FROM users WHERE LOWER(email)=?", (email,)).fetchone()
    if not target:
        conn.close()
        raise HTTPException(status_code=404, detail="User not found")
    try:
        conn.execute(
            "INSERT INTO follow_requests (from_user_id, to_user_id, relation_type) VALUES (?, ?, ?)",
            (user["id"], target["id"], relation),
        )
        conn.execute(
            "INSERT INTO notifications (user_id, type, title, message, data_json) VALUES (?, ?, ?, ?, ?)",
            (target["id"], "follow_request", "Nouvelle demande de suivi",
             f"{user.get('nom_parent') or user.get('nom_enfant') or user['email']} veut vous suivre",
             json.dumps({"from_user_id": user["id"], "relation": relation})),
        )
        conn.commit()
    except Exception:
        pass
    conn.close()
    return {"status": "SUCCESS"}


@app.patch("/api/follow-requests/{req_id}")
async def respond_follow_request(req_id: int, data: dict, user: dict = Depends(get_current_user)):
    action = data.get("action", "")
    if action not in ("accepted", "rejected"):
        raise HTTPException(status_code=400, detail="Invalid action")
    conn = get_db()
    req = conn.execute("SELECT * FROM follow_requests WHERE id=? AND to_user_id=?", (req_id, user["id"])).fetchone()
    if not req:
        conn.close()
        raise HTTPException(status_code=404, detail="Request not found")
    conn.execute("UPDATE follow_requests SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?", (action, req_id))
    conn.execute(
        "INSERT INTO notifications (user_id, type, title, message) VALUES (?, ?, ?, ?)",
        (req["from_user_id"], "follow_response",
         "Demande acceptée" if action == "accepted" else "Demande refusée",
         f"Votre demande de suivi a été {'acceptée' if action == 'accepted' else 'refusée'}"),
    )
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


@app.delete("/api/follow-requests/{req_id}")
async def delete_follow_request(req_id: int, user: dict = Depends(get_current_user)):
    conn = get_db()
    req = conn.execute("SELECT * FROM follow_requests WHERE id=?", (req_id,)).fetchone()
    if not req:
        conn.close()
        raise HTTPException(status_code=404, detail="Request not found")
    if req["from_user_id"] != user["id"] and req["to_user_id"] != user["id"] and user["role"] != "admin":
        conn.close()
        raise HTTPException(status_code=403, detail="Not authorized")
    conn.execute("DELETE FROM follow_requests WHERE id=?", (req_id,))
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


@app.get("/api/admin/relations")
async def admin_get_relations(user: dict = Depends(require_roles("admin"))):
    conn = get_db()
    rows = conn.execute("""
        SELECT fr.id, fr.from_user_id, fr.to_user_id, fr.relation_type, fr.status, fr.created_at,
               uf.email as from_email, uf.nom_parent as from_nom_parent, uf.nom_enfant as from_nom_enfant, uf.role as from_role,
               ut.email as to_email, ut.nom_parent as to_nom_parent, ut.nom_enfant as to_nom_enfant, ut.role as to_role
        FROM follow_requests fr
        JOIN users uf ON fr.from_user_id = uf.id
        JOIN users ut ON fr.to_user_id = ut.id
        ORDER BY fr.created_at DESC
    """).fetchall()
    conn.close()
    return [
        {"id": r["id"], "from_user_id": r["from_user_id"], "to_user_id": r["to_user_id"],
         "relation_type": r["relation_type"], "status": r["status"], "created_at": r["created_at"],
         "from_email": r["from_email"], "from_name": r["from_nom_parent"] or r["from_nom_enfant"], "from_role": r["from_role"],
         "to_email": r["to_email"], "to_name": r["to_nom_parent"] or r["to_nom_enfant"], "to_role": r["to_role"]}
        for r in rows
    ]


@app.post("/api/admin/relations")
async def admin_create_relation(data: dict, user: dict = Depends(require_roles("admin"))):
    conn = get_db()
    from_user = conn.execute("SELECT id FROM users WHERE LOWER(email)=?", (data.get("from_email", "").strip().lower(),)).fetchone()
    to_user = conn.execute("SELECT id FROM users WHERE LOWER(email)=?", (data.get("to_email", "").strip().lower(),)).fetchone()
    if not from_user or not to_user:
        conn.close()
        raise HTTPException(status_code=404, detail="User not found")
    relation_type = data.get("relation_type", "parent")
    status_val = data.get("status", "accepted")
    try:
        conn.execute(
            "INSERT INTO follow_requests (from_user_id, to_user_id, relation_type, status) VALUES (?, ?, ?, ?)",
            (from_user["id"], to_user["id"], relation_type, status_val),
        )
        conn.commit()
    except Exception:
        conn.close()
        raise HTTPException(status_code=400, detail="Relation already exists")
    conn.close()
    return {"status": "SUCCESS"}


@app.put("/api/admin/relations/{rel_id}")
async def admin_update_relation(rel_id: int, data: dict, user: dict = Depends(require_roles("admin"))):
    new_status = data.get("status", "")
    if new_status not in ("pending", "accepted", "rejected"):
        raise HTTPException(status_code=400, detail="Invalid status")
    conn = get_db()
    conn.execute("UPDATE follow_requests SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?", (new_status, rel_id))
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


@app.delete("/api/admin/relations/{rel_id}")
async def admin_delete_relation(rel_id: int, user: dict = Depends(require_roles("admin"))):
    conn = get_db()
    conn.execute("DELETE FROM follow_requests WHERE id=?", (rel_id,))
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


@app.get("/api/my-students")
async def get_my_students(user: dict = Depends(get_current_user)):
    conn = get_db()
    relation_map = {"parent": "parent", "teacher": "teacher", "aesh": "aesh"}
    relation = relation_map.get(user["role"], "teacher")
    rows = conn.execute(
        """SELECT u.id, u.nom_enfant, u.email FROM follow_requests fr
           JOIN users u ON fr.to_user_id=u.id
           WHERE fr.from_user_id=? AND fr.relation_type=? AND fr.status='accepted'""",
        (user["id"], relation),
    ).fetchall()
    conn.close()
    return [{"id": r["id"], "nom_enfant": r["nom_enfant"], "email": r["email"]} for r in rows]


@app.get("/api/students-progress")
async def get_students_progress(user: dict = Depends(require_roles("admin", "teacher", "aesh"))):
    conn = get_db()
    rows = conn.execute(
        "SELECT nom_eleve, COUNT(*) as session_count, SUM(temps_secondes) as total_time FROM sessions GROUP BY nom_eleve"
    ).fetchall()
    conn.close()
    return {r["nom_eleve"]: {"sessions": r["session_count"], "total_time": r["total_time"] or 0} for r in rows}


# --- NOTIFICATIONS ---
@app.get("/api/notifications")
async def get_notifications(user: dict = Depends(get_current_user)):
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 50", (user["id"],)
    ).fetchall()
    conn.close()
    return [{"id": r["id"], "type": r["type"], "title": r["title"], "message": r["message"],
             "is_read": r["is_read"], "data_json": r["data_json"], "created_at": r["created_at"]} for r in rows]


@app.patch("/api/notifications/{notif_id}/read")
async def mark_notification_read(notif_id: int, user: dict = Depends(get_current_user)):
    conn = get_db()
    conn.execute("UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?", (notif_id, user["id"]))
    conn.commit()
    conn.close()
    return {"status": "OK"}


@app.post("/api/notifications/read-all")
async def mark_all_notifications_read(user: dict = Depends(get_current_user)):
    conn = get_db()
    conn.execute("UPDATE notifications SET is_read=1 WHERE user_id=?", (user["id"],))
    conn.commit()
    conn.close()
    return {"status": "OK"}


# --- LESSON ASSIGNMENTS ---
@app.post("/api/lesson-assignments")
async def assign_lesson(data: dict, user: dict = Depends(require_roles("admin", "teacher"))):
    conn = get_db()
    conn.execute(
        "INSERT INTO lesson_assignments (lesson_id, class_id, student_id, assigned_by) VALUES (?, ?, ?, ?)",
        (data.get("lesson_id"), data.get("class_id"), data.get("student_id"), user["id"]),
    )
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


@app.get("/api/lesson-assignments")
async def get_lesson_assignments(user: dict = Depends(get_current_user)):
    conn = get_db()
    if user["role"] in ("admin", "teacher"):
        rows = conn.execute(
            "SELECT la.*, l.titre FROM lesson_assignments la JOIN lessons l ON la.lesson_id=l.id WHERE la.assigned_by=? ORDER BY la.created_at DESC",
            (user["id"],)
        ).fetchall()
    else:
        rows = conn.execute(
            """SELECT la.*, l.titre FROM lesson_assignments la JOIN lessons l ON la.lesson_id=l.id
               WHERE la.student_id=? OR la.class_id IN (SELECT class_id FROM class_members WHERE student_id=?)
               ORDER BY la.created_at DESC""",
            (user["id"], user["id"])
        ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


# --- LEÇONS & ADMIN ---
@app.get("/api/lessons")
async def get_lessons(niveau: Optional[str] = None):
    conn = get_db()
    if niveau and niveau != "all":
        rows = [dict(r) for r in conn.execute("SELECT * FROM lessons WHERE niveau = ? ORDER BY id ASC", (niveau,))]
    else:
        rows = [dict(r) for r in conn.execute("SELECT * FROM lessons ORDER BY id ASC")]
    conn.close()
    return rows


@app.post("/api/lessons")
async def create_lesson(payload: LessonPayload, user: dict = Depends(require_roles("admin", "teacher"))):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO lessons (niveau, titre, texte, image_url, q_question, q_choix1, q_choix2, q_reponse) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (
            payload.niveau,
            payload.titre.strip(),
            payload.texte.strip(),
            payload.image_url.strip(),
            payload.q_question.strip(),
            payload.q_choix1.strip(),
            payload.q_choix2.strip(),
            payload.q_reponse.strip(),
        ),
    )
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return {"status": "SUCCESS", "id": new_id}


@app.put("/api/lessons/{lesson_id}")
async def update_lesson(lesson_id: int, payload: LessonPayload, user: dict = Depends(require_roles("admin", "teacher"))):
    conn = get_db()
    conn.execute(
        """UPDATE lessons SET niveau = ?, titre = ?, texte = ?, image_url = ?,
           q_question = ?, q_choix1 = ?, q_choix2 = ?, q_reponse = ? WHERE id = ?""",
        (
            payload.niveau,
            payload.titre.strip(),
            payload.texte.strip(),
            payload.image_url.strip(),
            payload.q_question.strip(),
            payload.q_choix1.strip(),
            payload.q_choix2.strip(),
            payload.q_reponse.strip(),
            lesson_id,
        ),
    )
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


@app.delete("/api/lessons/{lesson_id}")
async def delete_lesson(lesson_id: int, user: dict = Depends(require_roles("admin", "teacher"))):
    conn = get_db()
    conn.execute("DELETE FROM lessons WHERE id = ?", (lesson_id,))
    conn.commit()
    conn.close()
    return {"status": "SUCCESS"}


@app.get("/api/lessons/all")
async def get_all_lessons(user: dict = Depends(require_roles("admin", "teacher"))):
    conn = get_db()
    rows = [dict(r) for r in conn.execute("SELECT * FROM lessons ORDER BY id DESC")]
    conn.close()
    return rows


@app.post("/api/lessons/update_text")
async def update_lesson_text(data: dict, user: dict = Depends(require_roles("admin", "teacher"))):
    conn = get_db()
    conn.execute("UPDATE lessons SET texte = ? WHERE id = ?", (data.get("texte", ""), data.get("id")))
    conn.commit()
    conn.close()
    return {"status": "OK"}


@app.post("/api/lessons/by_title")
async def get_lesson_by_title(data: dict):
    conn = get_db()
    row = conn.execute("SELECT texte FROM lessons WHERE titre = ?", (data.get("titre", ""),)).fetchone()
    conn.close()
    return {"texte": row["texte"] if row else ""}


# --- SESSIONS, HEATMAP, MOTS DIFFICILES & RÉGLAGES ---
@app.post("/api/sessions")
async def save_session(data: dict, user: dict = Depends(get_current_user)):
    conn = get_db()
    conn.execute(
        "INSERT INTO sessions (nom_eleve, matricule, titre_lecon, temps_secondes, blinks, distractions, heatmap_json) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (
            data.get("nom") or user["nom_enfant"] or user["email"],
            data.get("matricule", ""),
            data.get("titre", ""),
            int(data.get("time", 0)),
            int(data.get("blinks", 0)),
            int(data.get("dist", 0)),
            data.get("heatmap", "{}"),
        ),
    )
    conn.commit()
    conn.close()
    return {"status": "OK"}


@app.get("/api/sessions/{nom}")
async def get_sessions(nom: str, user: dict = Depends(get_current_user)):
    conn = get_db()
    rows = []
    for r in conn.execute(
        "SELECT * FROM sessions WHERE LOWER(nom_eleve) = LOWER(?) ORDER BY date_session DESC", (nom,)
    ):
        rows.append(
            {
                "id": r["id"],
                "date": r["date_session"],
                "titre": r["titre_lecon"],
                "temps_secondes": r["temps_secondes"],
                "blinks": r["blinks"],
                "distractions": r["distractions"],
                "heatmap": r["heatmap_json"],
            }
        )
    conn.close()
    return rows


@app.post("/api/difficult-words")
async def save_difficult_word(data: dict, user: dict = Depends(get_current_user)):
    mot = str(data.get("mot", "")).strip()
    if not mot:
        return {"status": "IGNORED"}
    conn = get_db()
    conn.execute(
        "INSERT INTO difficult_words (nom_eleve, matricule, mot, titre_lecon) VALUES (?, ?, ?, ?)",
        (
            data.get("nom") or user["nom_enfant"] or user["email"],
            data.get("matricule", ""),
            mot,
            data.get("titre_lecon", ""),
        ),
    )
    conn.commit()
    conn.close()
    return {"status": "OK"}


@app.get("/api/difficult-words/{nom}")
async def get_difficult_words(nom: str, user: dict = Depends(get_current_user)):
    conn = get_db()
    rows = [
        dict(r)
        for r in conn.execute(
            """SELECT mot, titre_lecon, COUNT(*) as count, MAX(date_enregistrement) as last_seen
               FROM difficult_words WHERE LOWER(nom_eleve) = LOWER(?)
               GROUP BY mot, titre_lecon ORDER BY count DESC LIMIT 50""",
            (nom,),
        )
    ]
    conn.close()
    return rows


@app.get("/api/settings/{nom}")
async def get_settings(nom: str):
    conn = get_db()
    r = conn.execute("SELECT * FROM settings WHERE LOWER(nom_eleve) = LOWER(?)", (nom,)).fetchone()
    conn.close()
    return {"yeux": r["seuil_yeux"], "dist": r["tolerance_dist"]} if r else {"yeux": 50, "dist": 20}


@app.post("/api/settings")
async def save_settings(data: dict, user: dict = Depends(get_current_user)):
    conn = get_db()
    conn.execute(
        """INSERT INTO settings (nom_eleve, seuil_yeux, tolerance_dist) VALUES (?, ?, ?)
           ON CONFLICT(nom_eleve) DO UPDATE SET seuil_yeux=excluded.seuil_yeux, tolerance_dist=excluded.tolerance_dist""",
        (data.get("nom") or user["nom_enfant"], int(data.get("yeux", 50)), int(data.get("dist", 20))),
    )
    conn.commit()
    conn.close()
    return {"status": "OK"}


# --- GAMIFICATION ---
@app.get("/api/gamification/{nom}")
async def get_gamification(nom: str, user: dict = Depends(get_current_user)):
    conn = get_db()
    r = conn.execute("SELECT * FROM gamification WHERE LOWER(nom_eleve) = LOWER(?)", (nom,)).fetchone()
    conn.close()
    if not r:
        return {"nom_eleve": nom, "xp": 0, "coins": 0, "hearts": 3, "unlocked_skins": ["none"], "active_skin": "none"}
    return {
        "nom_eleve": r["nom_eleve"],
        "xp": r["xp"],
        "coins": r["coins"],
        "hearts": r["hearts"],
        "unlocked_skins": json.loads(r["unlocked_skins"] or '["none"]'),
        "active_skin": r["active_skin"] or "none",
    }


@app.post("/api/gamification")
async def save_gamification(data: dict, user: dict = Depends(get_current_user)):
    nom = data.get("nom_eleve") or user["nom_enfant"] or user["email"]
    skins_json = json.dumps(data.get("unlocked_skins", ["none"]))
    conn = get_db()
    conn.execute(
        """INSERT INTO gamification (nom_eleve, xp, coins, hearts, unlocked_skins, active_skin, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
           ON CONFLICT(nom_eleve) DO UPDATE SET
           xp=excluded.xp, coins=excluded.coins, hearts=excluded.hearts,
           unlocked_skins=excluded.unlocked_skins, active_skin=excluded.active_skin,
           updated_at=CURRENT_TIMESTAMP""",
        (
            nom,
            int(data.get("xp", 0)),
            int(data.get("coins", 0)),
            int(data.get("hearts", 3)),
            skins_json,
            data.get("active_skin", "none"),
        ),
    )
    conn.commit()
    conn.close()
    return {"status": "OK"}


# --- AUDIO TTS (Edge-TTS + Secours automatique gTTS) ---
@app.post("/api/tts")
async def text_to_speech(data: dict):
    text = data.get("text", "").strip()
    lang = data.get("lang", "ar")
    if not text:
        return {"audio": "ERREUR"}

    voice = "ar-SA-ZariyahNeural" if lang == "ar" else "fr-FR-DeniseNeural"
    try:
        communicate = edge_tts.Communicate(text, voice)
        audio_bytes = io.BytesIO()
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_bytes.write(chunk["data"])
        raw = audio_bytes.getvalue()
        if len(raw) > 0:
            return {"audio": base64.b64encode(raw).decode("utf-8")}
    except Exception as e:
        print(f"[TTS] edge-tts indisponible ({e}), bascule sur gTTS...")

    try:
        tts = gTTS(text=text, lang="ar" if lang == "ar" else "fr")
        mp3_fp = io.BytesIO()
        tts.write_to_fp(mp3_fp)
        raw = mp3_fp.getvalue()
        return {"audio": base64.b64encode(raw).decode("utf-8")}
    except Exception as e2:
        print(f"[TTS] Erreur gTTS : {e2}")
        return {"audio": "ERREUR"}


GEMINI_FALLBACK_MODELS = [GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-2.0-flash"]


def _generate_with_fallback(contents):
    import time as _time
    last_err = None
    for attempt in range(2):
        for model_name in GEMINI_FALLBACK_MODELS:
            try:
                return client.models.generate_content(model=model_name, contents=contents)
            except Exception as e:
                last_err = e
                err_str = str(e)
                if "503" in err_str or "UNAVAILABLE" in err_str or "429" in err_str or "RESOURCE_EXHAUSTED" in err_str or "404" in err_str or "NOT_FOUND" in err_str:
                    continue
                raise
        if attempt == 0:
            _time.sleep(2)
    raise last_err


# --- ROUTES GEMINI IA ---
@app.post("/api/gemini/story")
async def gemini_story(data: dict):
    if not client:
        return {"erreur": "Clé GEMINI_API_KEY manquante dans .env"}
    mots = data.get("mots", "")
    lang = data.get("lang", "ar")
    level = data.get("level", "1")
    if lang == "fr":
        prompt = f"Écris une très courte histoire bienveillante pour un enfant de niveau {level} en français simple avec ces mots : {mots}. Réponds uniquement en JSON valide avec les clés 'titre' et 'texte'."
    else:
        prompt = f"Écris une très courte histoire pour enfant (niveau {level}) en arabe vocalisé (تشكيل) avec ces mots : {mots}. Réponds uniquement en JSON valide avec les clés 'titre' et 'texte'."
    try:
        res = _generate_with_fallback(prompt)
        txt = res.text.replace("```json", "").replace("```", "").strip()
        return json.loads(txt)
    except Exception as e:
        return {"erreur": str(e)}


@app.post("/api/gemini/evaluate")
async def gemini_evaluate(data: dict):
    child_answer = (data.get("reponse") or "").strip().lower()
    expected = (data.get("expected") or "").strip().lower()

    def _basic_check():
        if not expected:
            return {"correct": False, "message": "لا توجد إجابة مرجعية لهذا السؤال."}
        if expected in child_answer or child_answer in expected:
            return {"correct": True, "message": "أحسنت يا بطل! إجابة صحيحة."}
        return {"correct": False, "message": f"ليست الإجابة الصحيحة. الجواب هو: {data.get('expected', '')}"}

    if not client:
        return _basic_check()
    prompt = f"Texte: {data.get('texte')}\nQuestion: {data.get('question')}\nRéponse de l'enfant: {data.get('reponse')}\nÉvalue avec bienveillance en arabe court. Réponds en JSON avec les clés 'correct' (bool) et 'message' (string)."
    try:
        res = _generate_with_fallback(prompt)
        txt = res.text.replace("```json", "").replace("```", "").strip()
        return json.loads(txt)
    except Exception:
        return _basic_check()


@app.post("/api/gemini/bilan")
async def gemini_bilan(data: dict):
    if not client:
        return {"message": f"أحسنت يا {data.get('nom')}! لقد قرأت بشكل رائع اليوم."}
    prompt = f"Fais un court compliment encourageant en arabe (2 phrases max) pour l'enfant {data.get('nom')} qui a lu pendant {data.get('time')}s avec {data.get('dist')} distractions et gagné {data.get('coins')} pièces."
    try:
        res = _generate_with_fallback(prompt)
        return {"message": res.text.strip()}
    except Exception:
        return {"message": "أحسنت يا بطل! عمل رائع اليوم."}


@app.post("/api/gemini/calibration")
async def gemini_calibration(data: dict):
    emoji = data.get("emoji", "🍎")
    return {"message": f"انظر إلى {emoji} وابتسم للكاميرا يا بطل!"}


# --- LE GARDIEN IA (ÉVÉNEMENTS TEMPS RÉEL) ---
@app.post("/api/guardian/events")
async def log_guardian_event(data: dict, user: dict = Depends(get_current_user)):
    event_type = str(data.get("event_type", "")).strip()
    if not event_type:
        return {"status": "IGNORED"}
    nom = data.get("nom_eleve") or user["nom_enfant"] or user["email"]
    details = str(data.get("details", ""))[:200]
    conn = get_db()
    conn.execute(
        "INSERT INTO guardian_events (nom_eleve, event_type, details) VALUES (?, ?, ?)",
        (nom, event_type, details),
    )
    conn.commit()
    conn.close()
    return {"status": "OK"}


@app.get("/api/guardian/events/{nom}")
async def get_guardian_events(nom: str, user: dict = Depends(get_current_user)):
    conn = get_db()
    rows = [
        dict(r)
        for r in conn.execute(
            "SELECT id, nom_eleve, event_type, details, created_at FROM guardian_events WHERE LOWER(nom_eleve) = LOWER(?) ORDER BY created_at DESC LIMIT 50",
            (nom,),
        )
    ]
    conn.close()
    return rows


# --- OCR MANUSCRIT (Gemini Vision) ---
@app.post("/api/ocr/handwriting")
async def ocr_handwriting(payload: OcrPayload, user: dict = Depends(get_current_user)):
    if not client:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="OCR service requires GEMINI_API_KEY configuration on the server.",
        )
    raw_b64 = payload.image_base64
    mime_type = "image/jpeg"
    if raw_b64.startswith("data:"):
        header, raw_b64 = raw_b64.split(",", 1)
        if "image/png" in header:
            mime_type = "image/png"
    try:
        image_bytes = base64.b64decode(raw_b64)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid base64 image")

    lang_hint = "Arabic (with vocalization if visible)" if payload.lang == "ar" else "French"
    prompt = (
        f"Transcribe the handwritten text in this image accurately in {lang_hint}. "
        "Return ONLY valid JSON with keys 'text' (string) and 'language' ('ar' or 'fr')."
    )
    try:
        res = _generate_with_fallback([
            types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
            prompt,
        ])
        txt = res.text.replace("```json", "").replace("```", "").strip()
        parsed = json.loads(txt)
        return {"text": parsed.get("text", ""), "language": parsed.get("language", payload.lang)}
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"OCR processing failed: {e}")


# --- AESH ENDPOINTS ---

class AeshProfilePayload(BaseModel):
    telephone: str = ""
    region: str = ""
    specialites: str = ""
    disponibilites: str = ""


@app.get("/api/aesh/dashboard")
async def aesh_dashboard(user: dict = Depends(require_roles("aesh", "admin"))):
    conn = get_db()
    uid = user["id"]
    missions = conn.execute(
        "SELECT * FROM aesh_missions WHERE aesh_id = ? AND statut = 'active' ORDER BY CASE jour WHEN 'Lundi' THEN 1 WHEN 'Mardi' THEN 2 WHEN 'Mercredi' THEN 3 WHEN 'Jeudi' THEN 4 WHEN 'Vendredi' THEN 5 ELSE 6 END",
        (uid,),
    ).fetchall()
    candidature = conn.execute("SELECT * FROM aesh_candidatures WHERE aesh_id = ?", (uid,)).fetchone()
    next_mission = missions[0] if missions else None
    conn.close()
    return {
        "missions_count": len(missions),
        "next_mission": dict(next_mission) if next_mission else None,
        "candidature_statut": candidature["statut"] if candidature else "nouvelle",
    }


@app.get("/api/aesh/missions")
async def aesh_missions(user: dict = Depends(require_roles("aesh", "admin"))):
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM aesh_missions WHERE aesh_id = ? ORDER BY CASE jour WHEN 'Lundi' THEN 1 WHEN 'Mardi' THEN 2 WHEN 'Mercredi' THEN 3 WHEN 'Jeudi' THEN 4 WHEN 'Vendredi' THEN 5 ELSE 6 END, heure_debut",
        (user["id"],),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


@app.get("/api/aesh/profile")
async def aesh_profile(user: dict = Depends(require_roles("aesh", "admin"))):
    conn = get_db()
    row = conn.execute("SELECT * FROM aesh_profiles WHERE aesh_id = ?", (user["id"],)).fetchone()
    conn.close()
    if not row:
        return {"telephone": "", "region": "", "specialites": "", "disponibilites": ""}
    return dict(row)


@app.put("/api/aesh/profile")
async def aesh_update_profile(payload: AeshProfilePayload, user: dict = Depends(require_roles("aesh", "admin"))):
    conn = get_db()
    conn.execute(
        "INSERT INTO aesh_profiles (aesh_id, telephone, region, specialites, disponibilites, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(aesh_id) DO UPDATE SET telephone=?, region=?, specialites=?, disponibilites=?, updated_at=CURRENT_TIMESTAMP",
        (user["id"], payload.telephone, payload.region, payload.specialites, payload.disponibilites,
         payload.telephone, payload.region, payload.specialites, payload.disponibilites),
    )
    conn.commit()
    conn.close()
    return {"ok": True}


@app.get("/api/aesh/candidature")
async def aesh_candidature(user: dict = Depends(require_roles("aesh", "admin"))):
    conn = get_db()
    row = conn.execute("SELECT * FROM aesh_candidatures WHERE aesh_id = ?", (user["id"],)).fetchone()
    conn.close()
    if not row:
        return {"statut": "nouvelle", "date_soumission": "", "date_mise_a_jour": "", "etapes": []}
    statut = row["statut"]
    etapes = [
        {"label": "Candidature soumise", "date": row["date_soumission"], "done": True},
        {"label": "Dossier en cours d'examen", "date": row["date_mise_a_jour"] if statut in ("en_cours", "validee") else "", "done": statut in ("en_cours", "validee")},
        {"label": "Candidature validée", "date": row["date_mise_a_jour"] if statut == "validee" else "", "done": statut == "validee"},
    ]
    return {"statut": statut, "date_soumission": row["date_soumission"], "date_mise_a_jour": row["date_mise_a_jour"], "etapes": etapes}


# --- SPA SERVING (React production build if present, else legacy Jinja2) ---
@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    index_dist = os.path.join(FRONTEND_DIST, "index.html")
    if os.path.isfile(index_dist):
        return FileResponse(index_dist)
    return templates.TemplateResponse(request=request, name="index.html")


@app.get("/{full_path:path}")
async def spa_fallback(full_path: str):
    if full_path.startswith("api/") or full_path.startswith("static/"):
        raise HTTPException(status_code=404, detail="Not found")
    index_dist = os.path.join(FRONTEND_DIST, "index.html")
    if os.path.isfile(index_dist):
        return FileResponse(index_dist)
    raise HTTPException(status_code=404, detail="Not found")
