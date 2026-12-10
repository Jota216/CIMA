export type ProjectStatus = 'testing' | 'production' | 'finished' | 'maintenance' | 'cancelled';
export type NoteType = 'improvement' | 'bug' | 'update' | 'general';
export type FileSource = 'local' | 'github';
export type CalendarEventCategory = 'prueba' | 'tarea' | 'entrega' | 'recordatorio' | 'otro';
export type AiAgentId = 'gemini' | 'claude' | 'chatgpt' | 'cursor' | 'copilot' | 'custom';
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

export interface CalendarEvent {
    id: number;
    title: string;
    event_date: string;
    category: CalendarEventCategory;
    color: string;
    notes: string;
    project_id: string | null;
    project_name?: string | null;
    completed: number;
    created_at: string;
}

export interface GitStatus {
    isRepo: boolean;
    branch: string;
    hasRemote: boolean;
    changedFiles: number;
    filesPreview: string[];
}

export interface GitCommitResult {
    committed: boolean;
    pushed: boolean;
    hash?: string;
    error?: string;
}

export interface Note {
    id: number;
    project_id: number;
    content: string;
    type: NoteType;
    is_done: number;
    created_at: string;
    release_id?: number | null;
    deadline?: string | null
}

export interface Project {
    id: number;
    name: string;
    description: string;
    version: string;
    status: ProjectStatus;
    local_path: string;
    github_repo: string;
    gemini_notebook_url?: string;
    ai_agent?: string;
    created_at: string;
    updated_at: string;
    pending_notes?: number;
    notes?: Note[];
    deadline?: string | null
}

export interface FileNode {
    name: string;
    path: string;
    type: 'dir' | 'file';
    children?: FileNode[];
}

export interface FilesResponse {
    source: FileSource | null;
    tree?: FileNode[];
    error?: string;
}

export interface FilePreview {
    path: string;
    size: number;
    tooLarge: boolean;
    binary: boolean;
    content: string;
    error?: string;
}

export interface GithubRepo {
    full_name: string;
    private: boolean;
    default_branch: string;
}

export interface GraphNode {
    id: string;
    name: string;
    group: string;
}

export interface GraphLink {
    source: string;
    target: string;
}

export interface CommitItem {
    hash: string;
    message: string;
    author: string;
    date: string;
}

export interface ReleaseNote {
    id: number;
    content: string;
    type: NoteType;
}

export interface Release {
    id: number;
    project_id: number;
    version: string;
    title: string;
    summary: string;
    created_at: string;
    notes: ReleaseNote[];
}

export interface DeadlineItem {
    kind: 'project' | 'note';
    id: number;
    project_id: number;
    project_name: string;
    title: string;
    deadline: string;
    meta: string;
}

export interface StaleNoteItem {
    id: number;
    project_id: number;
    project_name: string;
    content: string;
    type: NoteType;
    deadline?: string | null;
    created_at: string;
    days_old: number;
}

export interface RecentReleaseItem {
    id: number;
    project_id: number;
    project_name: string;
    version: string;
    title: string;
    created_at: string;
}

export interface DashboardData {
    stats: {
        totalProjects: number;
        byStatus: Record<ProjectStatus, number>;
        totalNotes: number;
        doneNotes: number;
        completionRate: number;
    };
    deadlines: DeadlineItem[];
    staleNotes: StaleNoteItem[];
    recentReleases: RecentReleaseItem[];
    recentProjects: Project[];
}

export const API_URL =
    typeof window !== 'undefined' &&
    window.location.protocol === 'http:' &&
    window.location.port === '4710'
        ? 'http://127.0.0.1:4711/api'
        : '/api';

export const api = {
    getProjects: async (): Promise<Project[]> => {
        const res = await fetch(`${API_URL}/projects`);
        return res.json();
    },
    getProject: async (id: number): Promise<Project> => {
        const res = await fetch(`${API_URL}/projects/${id}`);
        return res.json();
    },
    createProject: async (data: Partial<Project>): Promise<Project> => {
        const res = await fetch(`${API_URL}/projects`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
        return res.json();
    },
    updateProject: async (id: number, data: Partial<Project>): Promise<Project> => {
        const res = await fetch(`${API_URL}/projects/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
        return res.json();
    },
    getDashboard: async (): Promise<DashboardData> => {
        const res = await fetch(`${API_URL}/dashboard`);
        return res.json();
    },
    createNote: async (
        projectId: number,
        content: string,
        type: NoteType,
        deadline?: string | null
    ): Promise<Note> => {
        const res = await fetch(`${API_URL}/projects/${projectId}/notes`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content, type, deadline: deadline || null }),
        });
        return res.json();
    },
    toggleNote: async (noteId: number, is_done: boolean): Promise<Note> => {
        const res = await fetch(`${API_URL}/notes/${noteId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ is_done }),
        });
        return res.json();
    },
    deleteNote: async (noteId: number): Promise<void> => {
        await fetch(`${API_URL}/notes/${noteId}`, { method: 'DELETE' });
    },
    getGithubRepos: async (): Promise<{ configured: boolean; repos: GithubRepo[]; error?: string }> => {
        const res = await fetch(`${API_URL}/github/repos`);
        return res.json();
    },
    getProjectFiles: async (projectId: number, source: FileSource | 'auto' = 'auto'): Promise<FilesResponse> => {
        const res = await fetch(`${API_URL}/projects/${projectId}/files?source=${source}`);
        return res.json();
    },
    getFileContent: async (projectId: number, relPath: string, source: FileSource): Promise<FilePreview> => {
        const res = await fetch(
            `${API_URL}/projects/${projectId}/file?path=${encodeURIComponent(relPath)}&source=${source}`
        );
        return res.json();
    },
    getHealth: async (): Promise<{ githubConfigured: boolean }> => {
        const res = await fetch(`${API_URL}/health`);
        return res.json();
    },
    getCalendarEvents: async (): Promise<CalendarEvent[]> => {
        const res = await fetch(`${API_URL}/calendar-events`);
        return res.json();
    },
    createCalendarEvent: async (data: {
        title: string;
        event_date: string;
        category: CalendarEventCategory;
        color?: string;
        notes?: string;
        project_id?: string | null;
        completed?: number;
    }): Promise<CalendarEvent & { error?: string }> => {
        const res = await fetch(`${API_URL}/calendar-events`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
        return res.json();
    },
    updateCalendarEvent: async (
        id: number,
        data: Partial<{
            title: string;
            event_date: string;
            category: CalendarEventCategory;
            color: string;
            notes: string;
            project_id: string | null;
            completed: number;
        }>
    ): Promise<CalendarEvent & { error?: string }> => {
        const res = await fetch(`${API_URL}/calendar-events/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
        return res.json();
    },
    deleteCalendarEvent: async (id: number): Promise<void> => {
        await fetch(`${API_URL}/calendar-events/${id}`, { method: 'DELETE' });
    },
    getProjectGraph: async (
        projectId: number
    ): Promise<{ configured: boolean; nodes: GraphNode[]; links: GraphLink[]; error?: string }> => {
        const res = await fetch(`${API_URL}/projects/${projectId}/graph`);
        return res.json();
    },
    getProjectCommits: async (
        projectId: number
    ): Promise<{ source: FileSource | null; commits: CommitItem[]; error?: string }> => {
        const res = await fetch(`${API_URL}/projects/${projectId}/commits`);
        return res.json();
    },
    getProjectReleases: async (projectId: number): Promise<Release[]> => {
        const res = await fetch(`${API_URL}/projects/${projectId}/releases`);
        return res.json();
    },
    getGitStatus: async (projectId: number): Promise<GitStatus> => {
        const res = await fetch(`${API_URL}/projects/${projectId}/git-status`);
        return res.json();
    },
    createRelease: async (
        projectId: number,
        data: {
            version: string;
            title: string;
            summary: string;
            doCommit?: boolean;
            doPush?: boolean;
        }
    ): Promise<Release & { gitResult?: GitCommitResult | null }> => {
        const res = await fetch(`${API_URL}/projects/${projectId}/releases`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
        return res.json();
    },
    openProjectLocal: async (
        projectId: number,
        target: 'ide' | 'folder'
    ): Promise<{ ok?: boolean; error?: string }> => {
        const res = await fetch(`${API_URL}/projects/${projectId}/open`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ target }),
        });
        return res.json();
    },
    getSettings: async (): Promise<SettingsResponse> => {
        const res = await fetch(`${API_URL}/settings`);
        return res.json();
    },
    updateSettings: async (data: Partial<CimaSettings>): Promise<SettingsResponse> => {
        const res = await fetch(`${API_URL}/settings`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
        return res.json();
    },
    uploadCustomIcon: async (payload: {
        filename: string;
        dataUrl: string;
        winPngDataUrl?: string;
    }): Promise<SettingsResponse & { error?: string }> => {
        const res = await fetch(`${API_URL}/settings/icon`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        return res.json();
    },
    resetSettings: async (): Promise<SettingsResponse> => {
        const res = await fetch(`${API_URL}/settings/reset`, {
            method: 'POST',
        });
        return res.json();
    },
};

export interface CimaSettings {
    language: 'es' | 'en';
    accentRgb: string;
    accentSoftRgb: string;
    tintRgb: string;
    bgOpacity: number;
    customIconPath: string;
    ideCommand: string;
    defaultAiAgent: AiAgentId;
    customAiAgentName: string;
    customAiAgentUrl: string;
    dashboardWidgets: DashboardWidgetItem[];
}

export interface SettingsResponse {
    settings: CimaSettings;
    hasCustomIcon: boolean;
    iconVersion: number;
    winIconPath: string;
}

export function getCustomIconUrl(iconVersion: number): string {
    return `${API_URL}/settings/icon?v=${iconVersion}`;
}

declare global {
    interface Window {
        cimaElectron?: {
            isElectron?: boolean;
            setWindowIcon: (iconPath: string) => Promise<{ ok: boolean }>;
        };
    }
}