import fs from 'fs';
import os from 'os';
import path from 'path';
import db from './db.js';

export type DashboardWidgetId =
    | 'metrics'
    | 'pulse'
    | 'stale_notes'
    | 'calendar'
    | 'quick_capture'
    | 'recent_releases'
    | 'github_repos'
    | 'recent_projects';

export interface DashboardWidgetItem {
    id: DashboardWidgetId;
    visible: boolean;
}

export const ALL_WIDGET_IDS: DashboardWidgetId[] = [
    'metrics',
    'pulse',
    'stale_notes',
    'calendar',
    'quick_capture',
    'recent_releases',
    'github_repos',
    'recent_projects',
];

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetItem[] = [
    { id: 'metrics', visible: true },
    { id: 'pulse', visible: true },
    { id: 'stale_notes', visible: true },
    { id: 'calendar', visible: true },
    { id: 'quick_capture', visible: true },
    { id: 'recent_releases', visible: true },
    { id: 'github_repos', visible: false },
    { id: 'recent_projects', visible: true },
];

export type AiAgentId = 'gemini' | 'claude' | 'chatgpt' | 'cursor' | 'copilot' | 'custom';

export interface VisualSettings {
    language: 'es' | 'en';
    accentRgb: string;
    accentSoftRgb: string;
    tintRgb: string;
    bgOpacity: number;
    customIconPath: string;
    defaultAiAgent: AiAgentId;
    customAiAgentName: string;
    customAiAgentUrl: string;
}

export interface CimaSettings extends VisualSettings {
    ideCommand: string;
    dashboardWidgets: DashboardWidgetItem[];
}

export interface SettingsState {
    settings: CimaSettings;
    hasCustomIcon: boolean;
    iconVersion: number;
    winIconPath: string;
}

export const DEFAULT_VISUAL_SETTINGS: VisualSettings = {
    language: 'es',
    accentRgb: '220, 38, 38',
    accentSoftRgb: '244, 63, 94',
    tintRgb: '10, 6, 8',
    bgOpacity: 0.52,
    customIconPath: '',
    defaultAiAgent: 'gemini',
    customAiAgentName: '',
    customAiAgentUrl: '',
};

const VALID_AI_AGENT_IDS = new Set<AiAgentId>([
    'gemini',
    'claude',
    'chatgpt',
    'cursor',
    'copilot',
    'custom',
]);

const ALLOWED_ICON_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.ico']);
const VALID_WIDGET_ID_SET = new Set<string>(ALL_WIDGET_IDS);

let iconVersionCounter = Date.now();

function getDbSetting(key: string): string | null {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
        | { value: string }
        | undefined;
    return row ? row.value : null;
}

function setDbSetting(key: string, value: string): void {
    db.prepare(`
        INSERT INTO settings (key, value, updated_at)
        VALUES (?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(key) DO UPDATE SET
          value = excluded.value,
          updated_at = CURRENT_TIMESTAMP
    `).run(key, value);
}

function deleteDbSetting(key: string): void {
    db.prepare('DELETE FROM settings WHERE key = ?').run(key);
}

export function getDefaultIdeCommand(): string {
    return (process.env.IDE_COMMAND || 'antigravity').replace(/^"|"$/g, '').trim() || 'antigravity';
}

export function getIdeCommand(): string {
    const stored = getDbSetting('ide_command');
    if (stored && stored.trim()) {
        const cleaned = stored.replace(/^"|"$/g, '').trim();
        if (cleaned) return cleaned;
    }
    return getDefaultIdeCommand();
}

export function sanitizeDashboardWidgets(raw: unknown): DashboardWidgetItem[] {
    const defaultVisibility = new Map<DashboardWidgetId, boolean>(
        DEFAULT_DASHBOARD_WIDGETS.map((w) => [w.id, w.visible])
    );
    const seen = new Set<DashboardWidgetId>();
    const result: DashboardWidgetItem[] = [];

    if (Array.isArray(raw)) {
        for (const item of raw) {
            if (!item || typeof item !== 'object') continue;
            const id = (item as Record<string, unknown>).id;
            if (typeof id !== 'string' || !VALID_WIDGET_ID_SET.has(id)) continue;
            const typedId = id as DashboardWidgetId;
            if (seen.has(typedId)) continue;
            seen.add(typedId);
            const rawVisible = (item as Record<string, unknown>).visible;
            const visible =
                typeof rawVisible === 'boolean'
                    ? rawVisible
                    : (defaultVisibility.get(typedId) ?? true);
            result.push({ id: typedId, visible });
        }
    }

    for (const id of ALL_WIDGET_IDS) {
        if (!seen.has(id)) {
            result.push({ id, visible: defaultVisibility.get(id) ?? true });
        }
    }

    return result;
}

export function getDashboardWidgets(): DashboardWidgetItem[] {
    const raw = getDbSetting('dashboard_widgets');
    if (!raw) return DEFAULT_DASHBOARD_WIDGETS.map((w) => ({ ...w }));
    try {
        return sanitizeDashboardWidgets(JSON.parse(raw));
    } catch {
        return DEFAULT_DASHBOARD_WIDGETS.map((w) => ({ ...w }));
    }
}

export function getUserDataDir(): string {
    const customDir = process.env.CIMA_USER_DATA_DIR?.trim();
    if (customDir) return path.resolve(customDir);

    const dbPath = process.env.CIMA_DB_PATH?.trim();
    if (dbPath) return path.dirname(path.resolve(dbPath));

    if (process.platform === 'win32') {
        const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
        return path.join(appData, 'CIMA');
    }
    if (process.platform === 'darwin') {
        return path.join(os.homedir(), 'Library', 'Application Support', 'CIMA');
    }
    return path.join(os.homedir(), '.config', 'CIMA');
}

function getSettingsFilePath(): string {
    return path.join(getUserDataDir(), 'settings.json');
}

function parseRgbTriplet(value: unknown, fallback: string): string {
    if (typeof value !== 'string') return fallback;
    const parts = value
        .split(',')
        .map((p) => Number(p.trim()))
        .filter((n) => Number.isFinite(n));
    if (parts.length !== 3) return fallback;
    const [r, g, b] = parts as [number, number, number];
    const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
    return `${clamp(r)}, ${clamp(g)}, ${clamp(b)}`;
}

function clampOpacity(value: unknown, fallback: number): number {
    const num = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(num)) return fallback;
    const clamped = Math.max(0.2, Math.min(0.9, num));
    return Math.round(clamped * 100) / 100;
}

function sanitizeVisualSettings(raw: unknown): VisualSettings {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const language = obj.language === 'en' ? 'en' : 'es';
    const customIconPath =
        typeof obj.customIconPath === 'string' && obj.customIconPath.trim() && fs.existsSync(obj.customIconPath.trim())
            ? obj.customIconPath.trim()
            : '';
    const defaultAiAgent =
        typeof obj.defaultAiAgent === 'string' && VALID_AI_AGENT_IDS.has(obj.defaultAiAgent as AiAgentId)
            ? (obj.defaultAiAgent as AiAgentId)
            : DEFAULT_VISUAL_SETTINGS.defaultAiAgent;
    const customAiAgentName =
        typeof obj.customAiAgentName === 'string' ? obj.customAiAgentName.trim().slice(0, 60) : '';
    const customAiAgentUrl =
        typeof obj.customAiAgentUrl === 'string' ? obj.customAiAgentUrl.trim().slice(0, 500) : '';

    return {
        language,
        accentRgb: parseRgbTriplet(obj.accentRgb, DEFAULT_VISUAL_SETTINGS.accentRgb),
        accentSoftRgb: parseRgbTriplet(obj.accentSoftRgb, DEFAULT_VISUAL_SETTINGS.accentSoftRgb),
        tintRgb: parseRgbTriplet(obj.tintRgb, DEFAULT_VISUAL_SETTINGS.tintRgb),
        bgOpacity: clampOpacity(obj.bgOpacity, DEFAULT_VISUAL_SETTINGS.bgOpacity),
        customIconPath,
        defaultAiAgent,
        customAiAgentName,
        customAiAgentUrl,
    };
}

function writeVisualSettingsFile(settings: VisualSettings) {
    const dir = getUserDataDir();
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(getSettingsFilePath(), JSON.stringify(settings, null, 2), 'utf-8');
}

function readVisualSettings(): VisualSettings {
    const filePath = getSettingsFilePath();
    if (!fs.existsSync(filePath)) {
        writeVisualSettingsFile(DEFAULT_VISUAL_SETTINGS);
        return { ...DEFAULT_VISUAL_SETTINGS };
    }

    try {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        return sanitizeVisualSettings(parsed);
    } catch {
        writeVisualSettingsFile(DEFAULT_VISUAL_SETTINGS);
        return { ...DEFAULT_VISUAL_SETTINGS };
    }
}

function resolveWinIconPath(settings: VisualSettings): string {
    if (!settings.customIconPath) return '';
    const winPng = path.join(getUserDataDir(), 'custom-icon-win.png');
    if (fs.existsSync(winPng)) return winPng;
    return fs.existsSync(settings.customIconPath) ? settings.customIconPath : '';
}

function toSettingsState(visual: VisualSettings): SettingsState {
    const hasCustomIcon = Boolean(visual.customIconPath && fs.existsSync(visual.customIconPath));
    const normalizedVisual = hasCustomIcon ? visual : { ...visual, customIconPath: '' };
    return {
        settings: {
            ...normalizedVisual,
            ideCommand: getIdeCommand(),
            dashboardWidgets: getDashboardWidgets(),
        },
        hasCustomIcon,
        iconVersion: iconVersionCounter,
        winIconPath: hasCustomIcon ? resolveWinIconPath(normalizedVisual) : '',
    };
}

export function getSettings(): SettingsState {
    return toSettingsState(readVisualSettings());
}

export function updateSettings(partial: Record<string, unknown>): SettingsState {
    if (typeof partial.ideCommand === 'string') {
        const cleaned = partial.ideCommand.replace(/^"|"$/g, '').trim();
        setDbSetting('ide_command', cleaned || getDefaultIdeCommand());
    }

    if (partial.dashboardWidgets !== undefined) {
        const sanitizedWidgets = sanitizeDashboardWidgets(partial.dashboardWidgets);
        setDbSetting('dashboard_widgets', JSON.stringify(sanitizedWidgets));
    }

    const currentVisual = readVisualSettings();
    const mergedVisual = sanitizeVisualSettings({
        ...currentVisual,
        ...partial,
        // Conservar customIconPath salvo que se limpie explícitamente con string vacío
        customIconPath:
            partial.customIconPath === ''
                ? ''
                : typeof partial.customIconPath === 'string' && partial.customIconPath.trim()
                    ? partial.customIconPath.trim()
                    : currentVisual.customIconPath,
    });
    writeVisualSettingsFile(mergedVisual);
    return toSettingsState(mergedVisual);
}

function removeExistingCustomIcons() {
    const dir = getUserDataDir();
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir)) {
        if (entry.startsWith('custom-icon')) {
            try {
                fs.unlinkSync(path.join(dir, entry));
            } catch {
                // Ignorar error si está bloqueado temporalmente
            }
        }
    }
}

export function saveCustomIcon(payload: {
    filename?: unknown;
    dataUrl?: unknown;
    winPngDataUrl?: unknown;
}): SettingsState {
    const dataUrl = typeof payload.dataUrl === 'string' ? payload.dataUrl.trim() : '';
    const match = dataUrl.match(/^data:image\/[a-zA-Z0-9.+-]+;base64,([A-Za-z0-9+/=]+)$/);
    if (!match || !match[1]) {
        throw new Error('Formato de imagen inválido.');
    }

    const rawFilename = typeof payload.filename === 'string' ? payload.filename.trim() : 'icon.png';
    const ext = path.extname(rawFilename).toLowerCase() || '.png';
    if (!ALLOWED_ICON_EXTS.has(ext)) {
        throw new Error('Formato no soportado. Usa .png, .jpg, .webp o .ico.');
    }

    const buffer = Buffer.from(match[1], 'base64');
    if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
        throw new Error('La imagen debe pesar menos de 8 MB.');
    }

    const dir = getUserDataDir();
    fs.mkdirSync(dir, { recursive: true });
    removeExistingCustomIcons();

    const destPath = path.join(dir, `custom-icon${ext}`);
    fs.writeFileSync(destPath, buffer);

    if (typeof payload.winPngDataUrl === 'string') {
        const pngMatch = payload.winPngDataUrl
            .trim()
            .match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
        if (pngMatch && pngMatch[1]) {
            const pngPath = path.join(dir, 'custom-icon-win.png');
            fs.writeFileSync(pngPath, Buffer.from(pngMatch[1], 'base64'));
        }
    }

    iconVersionCounter = Date.now();
    const currentVisual = readVisualSettings();
    const nextVisual: VisualSettings = { ...currentVisual, customIconPath: destPath };
    writeVisualSettingsFile(nextVisual);
    return toSettingsState(nextVisual);
}

export function resetSettings(): SettingsState {
    removeExistingCustomIcons();
    deleteDbSetting('ide_command');
    iconVersionCounter = Date.now();
    writeVisualSettingsFile(DEFAULT_VISUAL_SETTINGS);
    return toSettingsState(DEFAULT_VISUAL_SETTINGS);
}
