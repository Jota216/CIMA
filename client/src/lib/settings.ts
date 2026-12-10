import type { AiAgentId, CimaSettings, DashboardWidgetItem } from './api';

export interface ThemePreset {
    id: string;
    nameEs: string;
    nameEn: string;
    accentRgb: string;
    accentSoftRgb: string;
    tintRgb: string;
}

export interface IdePreset {
    id: string;
    label: string;
    command: string;
}

export interface AiAgentPreset {
    id: Exclude<AiAgentId, 'custom'>;
    label: string;
    url: string;
    domain: string;
}

export const IDE_PRESETS: IdePreset[] = [
    { id: 'antigravity', label: 'Antigravity', command: 'antigravity' },
    { id: 'vscode', label: 'Visual Studio Code', command: 'code' },
    { id: 'cursor', label: 'Cursor', command: 'cursor' },
    { id: 'windsurf', label: 'Windsurf', command: 'windsurf' },
    { id: 'zed', label: 'Zed', command: 'zed' },
];

export const AI_AGENT_PRESETS: AiAgentPreset[] = [
    { id: 'gemini', label: 'Gemini', url: 'https://gemini.google.com/app', domain: 'gemini.google.com' },
    { id: 'claude', label: 'Claude', url: 'https://claude.ai/new', domain: 'claude.ai' },
    { id: 'chatgpt', label: 'ChatGPT', url: 'https://chat.openai.com/', domain: 'chat.openai.com' },
    { id: 'cursor', label: 'Cursor Agent', url: 'https://cursor.com/agents', domain: 'cursor.com' },
    { id: 'copilot', label: 'GitHub Copilot', url: 'https://github.com/copilot', domain: 'github.com/copilot' },
];

const VALID_AI_AGENTS = new Set<AiAgentId>([
    'gemini',
    'claude',
    'chatgpt',
    'cursor',
    'copilot',
    'custom',
]);

export function resolveEffectiveAiAgent(
    projectAiAgent: string | undefined,
    settings: CimaSettings,
    fallbackCustomLabel = 'IA'
): { id: AiAgentId; name: string; url: string } {
    const cleanProject = (projectAiAgent || '').trim() as AiAgentId;
    const effectiveId: AiAgentId =
        cleanProject && VALID_AI_AGENTS.has(cleanProject)
            ? cleanProject
            : settings.defaultAiAgent && VALID_AI_AGENTS.has(settings.defaultAiAgent)
                ? settings.defaultAiAgent
                : 'gemini';

    if (effectiveId === 'custom') {
        const name = settings.customAiAgentName?.trim() || fallbackCustomLabel;
        const rawUrl = settings.customAiAgentUrl?.trim() || 'https://gemini.google.com/app';
        const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
        return { id: 'custom', name, url };
    }

    const preset = AI_AGENT_PRESETS.find((p) => p.id === effectiveId) || AI_AGENT_PRESETS[0];
    return { id: preset.id, name: preset.label, url: preset.url };
}

export function getIdeDisplayName(ideCommand?: string): string {
    const clean = (ideCommand || 'antigravity').replace(/^"|"$/g, '').trim();
    if (!clean) return 'Antigravity';
    const preset = IDE_PRESETS.find((p) => p.command.toLowerCase() === clean.toLowerCase());
    if (preset) return preset.label;
    const base = clean.split(/[\\/]/).pop() || clean;
    return base.replace(/\.exe$/i, '');
}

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

export const DEFAULT_SETTINGS: CimaSettings = {
    language: 'es',
    accentRgb: '220, 38, 38',
    accentSoftRgb: '244, 63, 94',
    tintRgb: '10, 6, 8',
    bgOpacity: 0.52,
    customIconPath: '',
    ideCommand: 'antigravity',
    defaultAiAgent: 'gemini',
    customAiAgentName: '',
    customAiAgentUrl: '',
    dashboardWidgets: DEFAULT_DASHBOARD_WIDGETS,
};

export const THEME_PRESETS: ThemePreset[] = [
    {
        id: 'crimson',
        nameEs: 'CIMA Carmesí',
        nameEn: 'CIMA Crimson',
        accentRgb: '220, 38, 38',
        accentSoftRgb: '244, 63, 94',
        tintRgb: '10, 6, 8',
    },
    {
        id: 'cyan',
        nameEs: 'Liquid Cyan',
        nameEn: 'Liquid Cyan',
        accentRgb: '6, 182, 212',
        accentSoftRgb: '56, 189, 248',
        tintRgb: '5, 11, 16',
    },
    {
        id: 'emerald',
        nameEs: 'Esmeralda',
        nameEn: 'Emerald',
        accentRgb: '16, 185, 129',
        accentSoftRgb: '52, 211, 153',
        tintRgb: '5, 13, 10',
    },
    {
        id: 'amethyst',
        nameEs: 'Amatista',
        nameEn: 'Amethyst',
        accentRgb: '139, 92, 246',
        accentSoftRgb: '192, 132, 252',
        tintRgb: '10, 7, 16',
    },
    {
        id: 'amber',
        nameEs: 'Ámbar',
        nameEn: 'Amber',
        accentRgb: '245, 158, 11',
        accentSoftRgb: '251, 191, 36',
        tintRgb: '13, 9, 5',
    },
];

function parseRgb(rgb: string): [number, number, number] {
    const parts = rgb
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isFinite(n));
    if (parts.length !== 3) return [220, 38, 38];
    const [r, g, b] = parts as [number, number, number];
    return [
        Math.max(0, Math.min(255, Math.round(r))),
        Math.max(0, Math.min(255, Math.round(g))),
        Math.max(0, Math.min(255, Math.round(b))),
    ];
}

export function rgbToHex(rgb: string): string {
    const [r, g, b] = parseRgb(rgb);
    return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

function mixWithWhite(rgb: string, weight: number): string {
    const [r, g, b] = parseRgb(rgb);
    const mix = (c: number) => Math.round(c + (255 - c) * weight);
    return `#${[mix(r), mix(g), mix(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

export function hexToThemeColors(hex: string): {
    accentRgb: string;
    accentSoftRgb: string;
    tintRgb: string;
} {
    const clean = hex.replace('#', '').trim();
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
        return {
            accentRgb: DEFAULT_SETTINGS.accentRgb,
            accentSoftRgb: DEFAULT_SETTINGS.accentSoftRgb,
            tintRgb: DEFAULT_SETTINGS.tintRgb,
        };
    }
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);

    const soft = (c: number) => Math.min(255, Math.round(c + (255 - c) * 0.28));
    const tint = (c: number) => Math.max(4, Math.min(18, Math.round(4 + (c / 255) * 10)));

    return {
        accentRgb: `${r}, ${g}, ${b}`,
        accentSoftRgb: `${soft(r)}, ${soft(g)}, ${soft(b)}`,
        tintRgb: `${tint(r)}, ${tint(g)}, ${tint(b)}`,
    };
}

export function applySettingsToDom(settings: CimaSettings) {
    const root = document.documentElement;
    root.style.setProperty('--cima-accent-rgb', settings.accentRgb);
    root.style.setProperty('--cima-accent-soft-rgb', settings.accentSoftRgb);
    root.style.setProperty('--cima-accent-light', mixWithWhite(settings.accentRgb, 0.58));
    root.style.setProperty('--cima-tint-rgb', settings.tintRgb);
    root.style.setProperty('--cima-bg-opacity', String(settings.bgOpacity));
    root.lang = settings.language;
}

export async function fileToIconPayload(file: File): Promise<{
    filename: string;
    dataUrl: string;
    winPngDataUrl?: string;
}> {
    const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
        reader.readAsDataURL(file);
    });

    let winPngDataUrl: string | undefined;
    try {
        winPngDataUrl = await new Promise<string | undefined>((resolve) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = 256;
                canvas.height = 256;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resolve(undefined);
                    return;
                }
                ctx.drawImage(img, 0, 0, 256, 256);
                resolve(canvas.toDataURL('image/png'));
            };
            img.onerror = () => resolve(undefined);
            img.src = dataUrl;
        });
    } catch {
        winPngDataUrl = undefined;
    }

    return {
        filename: file.name,
        dataUrl,
        ...(winPngDataUrl ? { winPngDataUrl } : {}),
    };
}
