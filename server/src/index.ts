import './env.js';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import type { Server } from 'http';
import { fileURLToPath } from 'url';
import db from './db.js';
import { buildFileTree, readFileSafe } from './fs.js';
import { buildGithubTree, hasGithubToken, listUserRepos, readGithubFile } from './github.js';
import { buildDependencyGraph } from './graph.js';
import { getGitStatus, commitAndPushLocal, getGithubCommits, getLocalCommits } from './commits.js';
import {
    getIdeCommand,
    getSettings,
    resetSettings,
    saveCustomIcon,
    updateSettings,
} from './settings.js';
import { spawn } from 'child_process';

const app = express();
const PORT = Number(process.env.PORT) || 4711;

app.use(cors());
app.use(express.json({ limit: '12mb' }));

// ================= PROYECTOS =================

app.get('/api/projects', (_req, res) => {
    const projects = db.prepare(`
    SELECT p.*,
      (SELECT COUNT(*) FROM notes n WHERE n.project_id = p.id AND n.is_done = 0) AS pending_notes
    FROM projects p
    ORDER BY p.updated_at DESC
  `).all();
    res.json(projects);
});

app.get('/api/projects/:id', (req, res) => {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado' });

    const notes = db.prepare(
        'SELECT * FROM notes WHERE project_id = ? ORDER BY is_done ASC, created_at DESC'
    ).all(req.params.id);

    res.json({ ...project, notes });
});

const VALID_PROJECT_AI_AGENTS = new Set(['', 'gemini', 'claude', 'chatgpt', 'cursor', 'copilot', 'custom']);
function sanitizeProjectAiAgent(val: unknown): string {
    if (typeof val !== 'string') return '';
    const clean = val.trim();
    return VALID_PROJECT_AI_AGENTS.has(clean) ? clean : '';
}

// Crear proyecto
app.post('/api/projects', (req, res) => {
    const {
        name,
        description = '',
        version = 'v0.1.0',
        status = 'testing',
        local_path = '',
        github_repo = '',
        deadline = null,
        gemini_notebook_url = '',
        ai_agent = '',
    } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'El nombre es obligatorio' });

    const cleanDeadline = typeof deadline === 'string' && deadline.trim() ? deadline.trim() : null;
    const cleanNotebookUrl =
        typeof gemini_notebook_url === 'string' ? gemini_notebook_url.trim() : '';
    const cleanAiAgent = sanitizeProjectAiAgent(ai_agent);

    const result = db.prepare(`
    INSERT INTO projects (name, description, version, status, local_path, github_repo, deadline, gemini_notebook_url, ai_agent)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
        name.trim(),
        description,
        version,
        status,
        local_path,
        github_repo,
        cleanDeadline,
        cleanNotebookUrl,
        cleanAiAgent
    );

    const created = db.prepare('SELECT * FROM projects WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(created);
});

// Actualizar proyecto
app.patch('/api/projects/:id', (req, res) => {
    const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id) as any;
    if (!existing) return res.status(404).json({ error: 'Proyecto no encontrado' });

    const name = req.body.name ?? existing.name;
    const description = req.body.description ?? existing.description;
    const version = req.body.version ?? existing.version;
    const status = req.body.status ?? existing.status;
    const local_path = req.body.local_path ?? existing.local_path;
    const github_repo = req.body.github_repo ?? existing.github_repo;
    const deadline =
        req.body.deadline !== undefined
            ? typeof req.body.deadline === 'string' && req.body.deadline.trim()
                ? req.body.deadline.trim()
                : null
            : existing.deadline;
    const gemini_notebook_url =
        req.body.gemini_notebook_url !== undefined
            ? typeof req.body.gemini_notebook_url === 'string'
                ? req.body.gemini_notebook_url.trim()
                : ''
            : existing.gemini_notebook_url ?? '';
    const ai_agent =
        req.body.ai_agent !== undefined
            ? sanitizeProjectAiAgent(req.body.ai_agent)
            : (existing.ai_agent ?? '');

    db.prepare(`
    UPDATE projects
    SET name = ?, description = ?, version = ?, status = ?, local_path = ?, github_repo = ?, deadline = ?, gemini_notebook_url = ?, ai_agent = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
        name,
        description,
        version,
        status,
        local_path,
        github_repo,
        deadline,
        gemini_notebook_url,
        ai_agent,
        req.params.id
    );

    const updated = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
    res.json(updated);
});

// Crear nota en un proyecto
app.post('/api/projects/:id/notes', (req, res) => {
    const { content, type = 'general', deadline = null } = req.body;
    if (!content?.trim()) return res.status(400).json({ error: 'El contenido es obligatorio' });

    const cleanDeadline = typeof deadline === 'string' && deadline.trim() ? deadline.trim() : null;

    const result = db.prepare(`
    INSERT INTO notes (project_id, content, type, deadline)
    VALUES (?, ?, ?, ?)
  `).run(req.params.id, content.trim(), type, cleanDeadline);

    db.prepare('UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(req.params.id);

    const created = db.prepare('SELECT * FROM notes WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(created);
});

// Marcar nota como completada/pendiente o editar contenido/deadline
app.patch('/api/notes/:id', (req, res) => {
    const existing = db.prepare('SELECT * FROM notes WHERE id = ?').get(req.params.id) as any;
    if (!existing) return res.status(404).json({ error: 'Nota no encontrada' });

    const content = req.body.content ?? existing.content;
    const type = req.body.type ?? existing.type;
    const is_done = req.body.is_done !== undefined ? (req.body.is_done ? 1 : 0) : existing.is_done;
    const deadline =
        req.body.deadline !== undefined
            ? typeof req.body.deadline === 'string' && req.body.deadline.trim()
                ? req.body.deadline.trim()
                : null
            : existing.deadline;

    db.prepare('UPDATE notes SET content = ?, type = ?, is_done = ?, deadline = ? WHERE id = ?')
        .run(content, type, is_done, deadline, req.params.id);

    const updated = db.prepare('SELECT * FROM notes WHERE id = ?').get(req.params.id);
    res.json(updated);
});

app.delete('/api/notes/:id', (req, res) => {
    db.prepare('DELETE FROM notes WHERE id = ?').run(req.params.id);
    res.status(204).send();
});

// ================= ARCHIVOS HÍBRIDOS (LOCAL + GITHUB) =================

// Listar repositorios de tu cuenta de GitHub
app.get('/api/github/repos', async (_req, res) => {
    try {
        const repos = await listUserRepos();
        res.json({ configured: hasGithubToken(), repos });
    } catch (err: any) {
        res.status(500).json({ configured: hasGithubToken(), repos: [], error: err.message });
    }
});

// Obtener árbol de archivos (local o github)
app.get('/api/projects/:id/files', async (req, res) => {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id) as any;
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado' });

    const requested = String(req.query.source || 'auto');
    const hasLocal = Boolean(project.local_path?.trim());
    const hasGithub = Boolean(project.github_repo?.trim());

    let activeSource: 'local' | 'github' | null = null;
    if (requested === 'local') activeSource = 'local';
    else if (requested === 'github') activeSource = 'github';
    else activeSource = hasLocal ? 'local' : hasGithub ? 'github' : null;

    if (!activeSource) {
        return res.json({ source: null, tree: [] });
    }

    try {
        if (activeSource === 'local') {
            if (!hasLocal) return res.json({ source: 'local', tree: [] });
            if (!fs.existsSync(project.local_path)) {
                return res.status(400).json({
                    source: 'local',
                    error: `La ruta no existe en este PC: ${project.local_path}`,
                });
            }
            const tree = buildFileTree(project.local_path);
            return res.json({ source: 'local', tree });
        } else {
            if (!hasGithub) return res.json({ source: 'github', tree: [] });
            const tree = await buildGithubTree(project.github_repo);
            return res.json({ source: 'github', tree });
        }
    } catch (err: any) {
        res.status(500).json({ source: activeSource, error: err.message || 'Error al cargar archivos' });
    }
});

// Leer contenido de un archivo (local o github)
app.get('/api/projects/:id/file', async (req, res) => {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id) as any;
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado' });

    const relPath = String(req.query.path || '');
    const source = String(req.query.source || 'local');
    if (!relPath) return res.status(400).json({ error: 'Falta la ruta del archivo' });

    try {
        const file =
            source === 'github'
                ? await readGithubFile(project.github_repo, relPath)
                : readFileSafe(project.local_path, relPath);
        res.json(file);
    } catch (err: any) {
        res.status(400).json({ error: err.message || 'No se pudo leer el archivo' });
    }
});

app.get('/api/health', (_req, res) => {
    res.json({
        status: 'ok',
        app: 'CIMA',
        githubConfigured: hasGithubToken(),
    });
});

// ================= GRAFO, COMMITS Y RELEASES (QOL) =================

// Grafo de dependencias de archivos (modo local)
app.get('/api/projects/:id/graph', (req, res) => {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id) as any;
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado' });

    if (!project.local_path?.trim() || !fs.existsSync(project.local_path)) {
        return res.json({ configured: false, nodes: [], links: [] });
    }

    try {
        const graph = buildDependencyGraph(project.local_path);
        res.json({ configured: true, ...graph });
    } catch (err: any) {
        res.status(500).json({ error: err.message || 'Error al construir grafo' });
    }
});

// Historial de commits (Local o GitHub)
app.get('/api/projects/:id/commits', async (req, res) => {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id) as any;
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado' });

    try {
        if (project.local_path?.trim() && fs.existsSync(project.local_path)) {
            const commits = getLocalCommits(project.local_path);
            if (commits.length > 0) return res.json({ source: 'local', commits });
        }
        if (project.github_repo?.trim()) {
            const commits = await getGithubCommits(project.github_repo);
            return res.json({ source: 'github', commits });
        }
        res.json({ source: null, commits: [] });
    } catch (err: any) {
        res.status(500).json({ error: err.message || 'Error al leer commits' });
    }
});

// Estado de Git local (para el modal de Documentar Update)
app.get('/api/projects/:id/git-status', (req, res) => {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id) as any;
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado' });

    const status = getGitStatus(String(project.local_path || '').trim());
    res.json(status);
});

// Listar historial de versiones documentadas (releases)
app.get('/api/projects/:id/releases', (req, res) => {
    const releases = db
        .prepare('SELECT * FROM releases WHERE project_id = ? ORDER BY created_at DESC, id DESC')
        .all(req.params.id) as any[];

    const withNotes = releases.map((r) => {
        const notes = db
            .prepare('SELECT id, content, type FROM notes WHERE release_id = ?')
            .all(r.id);
        return { ...r, notes };
    });

    res.json(withNotes);
});

// Documentar Update + commit/push opcional en Git local
app.post('/api/projects/:id/releases', (req, res) => {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id) as any;
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado' });

    const version = String(req.body.version || '').trim();
    const title = String(req.body.title || '').trim();
    const summary = String(req.body.summary || '').trim();
    const doCommit = Boolean(req.body.doCommit);
    const doPush = Boolean(req.body.doPush);

    if (!version) return res.status(400).json({ error: 'La versión es obligatoria' });

    const createReleaseTx = db.transaction(() => {
        const result = db
            .prepare('INSERT INTO releases (project_id, version, title, summary) VALUES (?, ?, ?, ?)')
            .run(req.params.id, version, title, summary);

        const releaseId = result.lastInsertRowid;

        db.prepare(
            'UPDATE notes SET release_id = ? WHERE project_id = ? AND is_done = 1 AND release_id IS NULL'
        ).run(releaseId, req.params.id);

        db.prepare(
            'UPDATE projects SET version = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
        ).run(version, req.params.id);

        return db.prepare('SELECT * FROM releases WHERE id = ?').get(releaseId) as any;
    });

    const created = createReleaseTx();

    let gitResult = null;
    if (doCommit && project.local_path?.trim()) {
        const commitMsg = title || `chore(release): ${version}`;
        console.log('[CIMA Git] Ejecutando commit en:', project.local_path, '| push:', doPush);
        gitResult = commitAndPushLocal(project.local_path.trim(), commitMsg, doPush);
        console.log('[CIMA Git] Resultado:', gitResult);
    }

    res.status(201).json({ ...created, gitResult });
});

// Abrir proyecto en Antigravity IDE o Explorador de Windows
app.post('/api/projects/:id/open', (req, res) => {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id) as any;
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado' });

    const localPath = String(project.local_path || '').trim();
    if (!localPath || !fs.existsSync(localPath)) {
        return res.status(400).json({ error: 'El proyecto no tiene una carpeta local válida.' });
    }

    const target = req.body.target === 'folder' ? 'folder' : 'ide';

    try {
        if (target === 'folder') {
            const cmd = process.platform === 'win32' ? 'explorer' : process.platform === 'darwin' ? 'open' : 'xdg-open';
            const child = spawn(cmd, [localPath], { detached: true, stdio: 'ignore', shell: true });
            child.unref();
        } else {
            const ideCmd = getIdeCommand();
            console.log('[CIMA IDE] Abriendo:', ideCmd, 'en', localPath);

            const child =
                process.platform === 'win32'
                    ? spawn('cmd', ['/c', 'start', '""', ideCmd, localPath], {
                        detached: true,
                        stdio: 'ignore',
                        windowsHide: true,
                    })
                    : spawn(ideCmd, [localPath], { detached: true, stdio: 'ignore' });

            child.on('error', (err) => console.error('[CIMA IDE] Error:', err.message));
            child.unref();
        }
        res.json({ ok: true });
    } catch (err: any) {
        res.status(500).json({ error: err.message || 'No se pudo abrir el proyecto' });
    }
});

// ================= DASHBOARD DE INICIO =================

app.get('/api/dashboard', (_req, res) => {
    // 1. Conteo de proyectos por estado
    const statusRows = db
        .prepare('SELECT status, COUNT(*) as count FROM projects GROUP BY status')
        .all() as { status: string; count: number }[];

    const byStatus: Record<string, number> = {
        production: 0,
        testing: 0,
        maintenance: 0,
        finished: 0,
        cancelled: 0,
    };
    let totalProjects = 0;
    for (const row of statusRows) {
        byStatus[row.status] = row.count;
        totalProjects += row.count;
    }

    // 2. Progreso global de notas (en proyectos no cancelados)
    const noteStats = db.prepare(`
    SELECT
      COUNT(*) as total,
      COALESCE(SUM(CASE WHEN n.is_done = 1 THEN 1 ELSE 0 END), 0) as done
    FROM notes n
    JOIN projects p ON p.id = n.project_id
    WHERE p.status != 'cancelled'
  `).get() as { total: number; done: number };

    const completionRate =
        noteStats.total > 0 ? Math.round((noteStats.done / noteStats.total) * 100) : 0;

    // 3. Deadlines (proyectos activos + notas pendientes con fecha límite)
    const projectDeadlines = db.prepare(`
    SELECT
      'project' as kind,
      id,
      id as project_id,
      name as project_name,
      name as title,
      deadline,
      status as meta
    FROM projects
    WHERE deadline IS NOT NULL AND TRIM(deadline) != ''
      AND status NOT IN ('finished', 'cancelled')
  `).all() as any[];

    const noteDeadlines = db.prepare(`
    SELECT
      'note' as kind,
      n.id,
      n.project_id,
      p.name as project_name,
      n.content as title,
      n.deadline,
      n.type as meta
    FROM notes n
    JOIN projects p ON p.id = n.project_id
    WHERE n.deadline IS NOT NULL AND TRIM(n.deadline) != ''
      AND n.is_done = 0
      AND p.status != 'cancelled'
  `).all() as any[];

    const deadlines = [...projectDeadlines, ...noteDeadlines].sort((a, b) =>
        a.deadline.localeCompare(b.deadline)
    );

    // 4. Notas pendientes sin revisar (>= 7 días de antigüedad)
    const staleNotes = db.prepare(`
    SELECT
      n.id,
      n.project_id,
      p.name as project_name,
      n.content,
      n.type,
      n.deadline,
      n.created_at,
      CAST(julianday('now') - julianday(n.created_at) AS INTEGER) as days_old
    FROM notes n
    JOIN projects p ON p.id = n.project_id
    WHERE n.is_done = 0
      AND p.status NOT IN ('finished', 'cancelled')
      AND (julianday('now') - julianday(n.created_at)) >= 7
    ORDER BY n.created_at ASC
    LIMIT 6
  `).all();

    // 5. Últimas updates documentadas (releases)
    const recentReleases = db.prepare(`
    SELECT
      r.id,
      r.project_id,
      p.name as project_name,
      r.version,
      r.title,
      r.created_at
    FROM releases r
    JOIN projects p ON p.id = r.project_id
    ORDER BY r.created_at DESC, r.id DESC
    LIMIT 5
  `).all();

    // 6. Proyectos recientes para el dock inferior ("Continuar donde quedaste")
    const recentProjects = db.prepare(`
    SELECT p.*,
      (SELECT COUNT(*) FROM notes n WHERE n.project_id = p.id AND n.is_done = 0) AS pending_notes
    FROM projects p
    WHERE p.status != 'cancelled'
    ORDER BY p.updated_at DESC
    LIMIT 4
  `).all();

    res.json({
        stats: {
            totalProjects,
            byStatus,
            totalNotes: noteStats.total,
            doneNotes: noteStats.done,
            completionRate,
        },
        deadlines,
        staleNotes,
        recentReleases,
        recentProjects,
    });
});

// ================= CONFIGURACIÓN PERSISTENTE =================

app.get('/api/settings', (_req, res) => {
    try {
        res.json(getSettings());
    } catch (err: any) {
        res.status(500).json({ error: err?.message || 'No se pudo leer la configuración' });
    }
});

app.patch('/api/settings', (req, res) => {
    try {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        res.json(updateSettings(body));
    } catch (err: any) {
        res.status(400).json({ error: err?.message || 'No se pudo guardar la configuración' });
    }
});

app.post('/api/settings/icon', (req, res) => {
    try {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        res.json(saveCustomIcon(body));
    } catch (err: any) {
        res.status(400).json({ error: err?.message || 'No se pudo guardar el ícono' });
    }
});

app.get('/api/settings/icon', (_req, res) => {
    const state = getSettings();
    if (!state.hasCustomIcon || !state.settings.customIconPath) {
        return res.status(404).end();
    }
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(path.resolve(state.settings.customIconPath));
});

app.post('/api/settings/reset', (_req, res) => {
    try {
        res.json(resetSettings());
    } catch (err: any) {
        res.status(500).json({ error: err?.message || 'No se pudo restablecer la configuración' });
    }
});

// ================= CALENDARIO: EVENTOS PERSONALIZADOS =================

const VALID_EVENT_CATEGORIES = new Set(['prueba', 'tarea', 'entrega', 'recordatorio', 'otro']);
const DEFAULT_CATEGORY_COLORS: Record<string, string> = {
    prueba: '#f43f5e',
    tarea: '#38bdf8',
    entrega: '#f59e0b',
    recordatorio: '#a855f7',
    otro: '#10b981',
};

function selectJoinedCalendarEvent(id: number | bigint) {
    return db
        .prepare(`
            SELECT ce.*, p.name AS project_name
            FROM calendar_events ce
            LEFT JOIN projects p ON CAST(p.id AS TEXT) = ce.project_id
            WHERE ce.id = ?
        `)
        .get(id);
}

app.get('/api/calendar-events', (_req, res) => {
    const events = db
        .prepare(`
            SELECT ce.*, p.name AS project_name
            FROM calendar_events ce
            LEFT JOIN projects p ON CAST(p.id AS TEXT) = ce.project_id
            ORDER BY ce.completed ASC, ce.event_date ASC, ce.id ASC
        `)
        .all();
    res.json(events);
});

app.post('/api/calendar-events', (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const eventDate = typeof req.body?.event_date === 'string' ? req.body.event_date.trim() : '';
    const rawCategory = typeof req.body?.category === 'string' ? req.body.category.trim() : 'otro';

    if (!title) {
        return res.status(400).json({ error: 'El título del evento es obligatorio.' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
        return res.status(400).json({ error: 'La fecha debe tener formato YYYY-MM-DD.' });
    }
    if (!VALID_EVENT_CATEGORIES.has(rawCategory)) {
        return res.status(400).json({ error: 'Categoría de evento no válida.' });
    }

    const rawColor = typeof req.body?.color === 'string' ? req.body.color.trim() : '';
    const color = rawColor || DEFAULT_CATEGORY_COLORS[rawCategory];
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';
    const projectId =
        req.body?.project_id !== null &&
        req.body?.project_id !== undefined &&
        String(req.body.project_id).trim() !== ''
            ? String(req.body.project_id).trim()
            : null;
    const completed = req.body?.completed ? 1 : 0;
    const createdAt = new Date().toISOString();

    const result = db
        .prepare(`
            INSERT INTO calendar_events (title, event_date, category, color, notes, project_id, completed, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(title, eventDate, rawCategory, color, notes, projectId, completed, createdAt);

    res.status(201).json(selectJoinedCalendarEvent(result.lastInsertRowid));
});

app.put('/api/calendar-events/:id', (req, res) => {
    const existing = db
        .prepare('SELECT * FROM calendar_events WHERE id = ?')
        .get(req.params.id) as any;
    if (!existing) {
        return res.status(404).json({ error: 'Evento de calendario no encontrado.' });
    }

    const title =
        req.body?.title !== undefined
            ? typeof req.body.title === 'string'
                ? req.body.title.trim()
                : ''
            : existing.title;
    const eventDate =
        req.body?.event_date !== undefined
            ? typeof req.body.event_date === 'string'
                ? req.body.event_date.trim()
                : ''
            : existing.event_date;
    const category =
        req.body?.category !== undefined
            ? typeof req.body.category === 'string'
                ? req.body.category.trim()
                : ''
            : existing.category;

    if (!title) {
        return res.status(400).json({ error: 'El título del evento es obligatorio.' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
        return res.status(400).json({ error: 'La fecha debe tener formato YYYY-MM-DD.' });
    }
    if (!VALID_EVENT_CATEGORIES.has(category)) {
        return res.status(400).json({ error: 'Categoría de evento no válida.' });
    }

    const color =
        req.body?.color !== undefined
            ? (typeof req.body.color === 'string' && req.body.color.trim()) ||
              DEFAULT_CATEGORY_COLORS[category]
            : existing.color || DEFAULT_CATEGORY_COLORS[category];
    const notes =
        req.body?.notes !== undefined
            ? typeof req.body.notes === 'string'
                ? req.body.notes.trim()
                : ''
            : existing.notes ?? '';
    const projectId =
        req.body?.project_id !== undefined
            ? req.body.project_id !== null && String(req.body.project_id).trim() !== ''
                ? String(req.body.project_id).trim()
                : null
            : existing.project_id;
    const completed =
        req.body?.completed !== undefined ? (req.body.completed ? 1 : 0) : existing.completed;

    db.prepare(`
        UPDATE calendar_events
        SET title = ?, event_date = ?, category = ?, color = ?, notes = ?, project_id = ?, completed = ?
        WHERE id = ?
    `).run(title, eventDate, category, color, notes, projectId, completed, req.params.id);

    res.json(selectJoinedCalendarEvent(Number(req.params.id)));
});

app.delete('/api/calendar-events/:id', (req, res) => {
    const result = db.prepare('DELETE FROM calendar_events WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
        return res.status(404).json({ error: 'Evento de calendario no encontrado.' });
    }
    res.status(204).send();
});

// ================= AUTO-APAGADO (SOLO MODO ACCESO DIRECTO) =================

const isAutoShutdownEnabled = () =>
    process.env.CIMA_AUTO_SHUTDOWN === '1' && process.env.CIMA_ELECTRON !== '1';

let activeClients = 0;
let hasEverConnected = false;
let shutdownTimer: ReturnType<typeof setTimeout> | null = null;
let initialWatchdog: ReturnType<typeof setTimeout> | null = null;

if (isAutoShutdownEnabled()) {
    // Seguridad: si nunca llegó a conectarse ningún cliente en 90s desde el arranque, cerrar
    initialWatchdog = setTimeout(() => {
        if (isAutoShutdownEnabled() && !hasEverConnected && activeClients <= 0) {
            console.log('[CIMA] Ningún cliente se conectó en 90s. Cerrando servidores...');
            process.exit(0);
        }
    }, 90_000);
}

app.get('/api/lifecycle', (req, res) => {
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
    });
    res.flushHeaders?.();

    activeClients++;
    hasEverConnected = true;

    if (initialWatchdog) {
        clearTimeout(initialWatchdog);
        initialWatchdog = null;
    }
    if (shutdownTimer) {
        clearTimeout(shutdownTimer);
        shutdownTimer = null;
    }

    res.write(': connected\n\n');

    const keepAliveId = setInterval(() => {
        res.write(': ping\n\n');
    }, 30_000);

    req.on('close', () => {
        clearInterval(keepAliveId);
        activeClients = Math.max(0, activeClients - 1);

        if (isAutoShutdownEnabled() && activeClients <= 0) {
            if (shutdownTimer) clearTimeout(shutdownTimer);
            shutdownTimer = setTimeout(() => {
                if (isAutoShutdownEnabled() && activeClients <= 0) {
                    console.log('[CIMA] Sin pestañas activas. Cerrando servidores...');
                    process.exit(0);
                }
            }, 10_000);
        }
    });
});

export interface StartServerOptions {
    port?: number;
    clientDistPath?: string;
}

let staticConfigured = false;

export function startServer(options?: StartServerOptions): Server {
    const targetPort = options?.port ?? PORT;
    const distPath = options?.clientDistPath?.trim();

    if (!staticConfigured && distPath && fs.existsSync(distPath)) {
        const resolvedDist = path.resolve(distPath);
        app.use(express.static(resolvedDist));
        // Express 5 compatible SPA fallback
        app.use((req, res, next) => {
            if (req.path.startsWith('/api')) return next();
            if (req.method !== 'GET' && req.method !== 'HEAD') return next();
            res.sendFile(path.join(resolvedDist, 'index.html'));
        });
        staticConfigured = true;
    }

    const server = app.listen(targetPort, '127.0.0.1', () => {
        console.log(`Servidor CIMA corriendo en http://127.0.0.1:${targetPort}`);
    });

    return server;
}

const currentFile = path.resolve(fileURLToPath(import.meta.url));
const entryFile = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (entryFile === currentFile) {
    startServer();
}