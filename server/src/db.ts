import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.CIMA_DB_PATH?.trim()
  ? path.resolve(process.env.CIMA_DB_PATH.trim())
  : path.join(__dirname, '..', 'cima.db');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db: Database.Database = new Database(dbPath);

// Activar llaves foráneas y modo WAL para mejor rendimiento
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

// Crear tablas
db.exec(`
  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    version TEXT DEFAULT 'v0.1.0',
    status TEXT NOT NULL DEFAULT 'testing'
      CHECK (status IN ('testing', 'production', 'finished', 'maintenance', 'cancelled')),
    local_path TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'general'
      CHECK (type IN ('improvement', 'bug', 'update', 'general')),
    is_done INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
  );
`);

// Migración segura: agregar github_repo si no existe
const projectColumns = db.prepare('PRAGMA table_info(projects)').all() as { name: string }[];
if (!projectColumns.some((col) => col.name === 'github_repo')) {
  db.exec("ALTER TABLE projects ADD COLUMN github_repo TEXT DEFAULT ''");
}

// Tabla de historial de versiones (Documentar Update)
db.exec(`
  CREATE TABLE IF NOT EXISTS releases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    version TEXT NOT NULL,
    title TEXT DEFAULT '',
    summary TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
  );
`);

// Migración segura: agregar release_id a notes si no existe
const noteColumns = db.prepare('PRAGMA table_info(notes)').all() as { name: string }[];
if (!noteColumns.some((col) => col.name === 'release_id')) {
  db.exec('ALTER TABLE notes ADD COLUMN release_id INTEGER DEFAULT NULL');
}

// La base de datos inicia vacía para nuevos usuarios (sin datos de ejemplo).

// Migración segura: agregar columna deadline a projects y notes si no existen
function ensureColumn(table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('projects', 'deadline', 'TEXT DEFAULT NULL');
ensureColumn('notes', 'deadline', 'TEXT DEFAULT NULL');
ensureColumn('projects', 'gemini_notebook_url', "TEXT DEFAULT ''");
ensureColumn('projects', 'ai_agent', "TEXT DEFAULT ''");

// Tablas de configuración persistente y eventos personalizados de calendario
db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS calendar_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    event_date TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'otro'
      CHECK (category IN ('prueba', 'tarea', 'entrega', 'recordatorio', 'otro')),
    color TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    project_id TEXT DEFAULT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

export default db;