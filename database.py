import sqlite3
from passlib.context import CryptContext

DB_NAME = "lunoo.db"
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def get_db():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            role TEXT DEFAULT 'parent',
            nom_parent TEXT,
            nom_enfant TEXT,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            is_active INTEGER DEFAULT 1,
            date_creation TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Add is_active column if missing (existing DBs)
    try:
        cursor.execute("SELECT is_active FROM users LIMIT 1")
    except sqlite3.OperationalError:
        cursor.execute("ALTER TABLE users ADD COLUMN is_active INTEGER DEFAULT 1")

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS classes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            teacher_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            invite_code TEXT UNIQUE NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (teacher_id) REFERENCES users(id)
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS class_members (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            class_id INTEGER NOT NULL,
            student_id INTEGER NOT NULL,
            joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (class_id) REFERENCES classes(id),
            FOREIGN KEY (student_id) REFERENCES users(id),
            UNIQUE(class_id, student_id)
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS follow_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            from_user_id INTEGER NOT NULL,
            to_user_id INTEGER NOT NULL,
            relation_type TEXT NOT NULL,
            status TEXT DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (from_user_id) REFERENCES users(id),
            FOREIGN KEY (to_user_id) REFERENCES users(id),
            UNIQUE(from_user_id, to_user_id, relation_type)
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS lesson_assignments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            lesson_id INTEGER NOT NULL,
            class_id INTEGER,
            student_id INTEGER,
            assigned_by INTEGER NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (lesson_id) REFERENCES lessons(id),
            FOREIGN KEY (class_id) REFERENCES classes(id),
            FOREIGN KEY (student_id) REFERENCES users(id),
            FOREIGN KEY (assigned_by) REFERENCES users(id)
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            type TEXT NOT NULL,
            title TEXT NOT NULL,
            message TEXT DEFAULT '',
            is_read INTEGER DEFAULT 0,
            data_json TEXT DEFAULT '{}',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS lessons (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            niveau TEXT DEFAULT '1',
            titre TEXT NOT NULL,
            texte TEXT NOT NULL,
            image_url TEXT DEFAULT '',
            q_question TEXT DEFAULT '',
            q_choix1 TEXT DEFAULT '',
            q_choix2 TEXT DEFAULT '',
            q_reponse TEXT DEFAULT ''
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nom_eleve TEXT,
            matricule TEXT,
            titre_lecon TEXT,
            temps_secondes INTEGER,
            blinks INTEGER,
            distractions INTEGER,
            heatmap_json TEXT,
            date_session TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS settings (
            nom_eleve TEXT PRIMARY KEY,
            seuil_yeux INTEGER DEFAULT 50,
            tolerance_dist INTEGER DEFAULT 20
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS difficult_words (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nom_eleve TEXT NOT NULL,
            matricule TEXT DEFAULT '',
            mot TEXT NOT NULL,
            titre_lecon TEXT DEFAULT '',
            date_enregistrement TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS gamification (
            nom_eleve TEXT PRIMARY KEY,
            xp INTEGER DEFAULT 0,
            coins INTEGER DEFAULT 0,
            hearts INTEGER DEFAULT 3,
            unlocked_skins TEXT DEFAULT '["none"]',
            active_skin TEXT DEFAULT 'none',
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS guardian_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nom_eleve TEXT NOT NULL,
            event_type TEXT NOT NULL,
            details TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS aesh_missions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            aesh_id INTEGER NOT NULL,
            eleve TEXT NOT NULL,
            ecole TEXT DEFAULT '',
            type_trouble TEXT DEFAULT '',
            jour TEXT DEFAULT '',
            heure_debut TEXT DEFAULT '',
            heure_fin TEXT DEFAULT '',
            statut TEXT DEFAULT 'active',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (aesh_id) REFERENCES users(id)
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS aesh_candidatures (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            aesh_id INTEGER NOT NULL UNIQUE,
            statut TEXT DEFAULT 'nouvelle',
            date_soumission TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            date_mise_a_jour TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (aesh_id) REFERENCES users(id)
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS aesh_profiles (
            aesh_id INTEGER PRIMARY KEY,
            telephone TEXT DEFAULT '',
            region TEXT DEFAULT '',
            specialites TEXT DEFAULT '',
            disponibilites TEXT DEFAULT '',
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (aesh_id) REFERENCES users(id)
        )
    """)

    cursor.execute("SELECT COUNT(*) FROM lessons")
    if cursor.fetchone()[0] == 0:
        cursor.execute("""
            INSERT INTO lessons (niveau, titre, texte, q_question, q_choix1, q_choix2, q_reponse)
            VALUES ('1', 'الدرس الأول', 'مرحباً بكم في تطبيق لونو للقراءة الذكية.', 'ما اسم التطبيق؟', 'لونو', 'كتاب', 'لونو')
        """)
        cursor.execute("""
            INSERT INTO lessons (niveau, titre, texte, q_question, q_choix1, q_choix2, q_reponse)
            VALUES ('1', 'Le petit chat', 'Le petit chat dort sur le tapis doux. Il rêve de papillons bleus.', 'Où dort le petit chat ?', 'Sur le tapis', 'Dans le jardin', 'Sur le tapis')
        """)

    # Seed default demo accounts with proper bcrypt hashes if they don't exist
    demo_accounts = [
        ("admin", "Admin LUNOO", "Admin", "admin@lunoo.local", "admin1234"),
        ("teacher", "Professeur LUNOO", "Classe A", "teacher@lunoo.local", "teacher1234"),
        ("parent", "Parent Démo", "Enfant", "parent@lunoo.local", "parent1234"),
        ("child", "Parent Démo", "Enfant", "enfant@lunoo.local", "enfant1234"),
        ("aesh", "AESH Démo", "AESH", "aesh@lunoo.local", "aesh1234"),
    ]
    for role, nom_parent, nom_enfant, email, raw_pw in demo_accounts:
        cursor.execute("SELECT id FROM users WHERE email = ?", (email,))
        if not cursor.fetchone():
            cursor.execute(
                "INSERT INTO users (role, nom_parent, nom_enfant, email, password_hash) VALUES (?, ?, ?, ?, ?)",
                (role, nom_parent, nom_enfant, email, pwd_context.hash(raw_pw)),
            )

    # Seed AESH demo data
    aesh_row = cursor.execute("SELECT id FROM users WHERE email = 'aesh@lunoo.local'").fetchone()
    if aesh_row:
        aesh_id = aesh_row[0]
        if not cursor.execute("SELECT id FROM aesh_candidatures WHERE aesh_id = ?", (aesh_id,)).fetchone():
            cursor.execute("INSERT INTO aesh_candidatures (aesh_id, statut) VALUES (?, 'en_cours')", (aesh_id,))
        if not cursor.execute("SELECT aesh_id FROM aesh_profiles WHERE aesh_id = ?", (aesh_id,)).fetchone():
            cursor.execute(
                "INSERT INTO aesh_profiles (aesh_id, telephone, region, specialites, disponibilites) VALUES (?, ?, ?, ?, ?)",
                (aesh_id, "06 12 34 56 78", "Île-de-France", "Dyslexie, Dyspraxie", "Lundi-Vendredi 8h-16h"),
            )
        if not cursor.execute("SELECT id FROM aesh_missions WHERE aesh_id = ?", (aesh_id,)).fetchone():
            missions = [
                (aesh_id, "Enfant", "École Molière", "Dyslexie", "Lundi", "08:30", "11:30", "active"),
                (aesh_id, "Enfant", "École Molière", "Dyslexie", "Mardi", "08:30", "11:30", "active"),
                (aesh_id, "Enfant", "École Molière", "Dyslexie", "Jeudi", "13:30", "16:00", "active"),
                (aesh_id, "Lina B.", "École Victor Hugo", "Dyspraxie", "Mercredi", "09:00", "12:00", "active"),
                (aesh_id, "Lina B.", "École Victor Hugo", "Dyspraxie", "Vendredi", "09:00", "12:00", "active"),
            ]
            cursor.executemany(
                "INSERT INTO aesh_missions (aesh_id, eleve, ecole, type_trouble, jour, heure_debut, heure_fin, statut) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                missions,
            )

    conn.commit()
    conn.close()
