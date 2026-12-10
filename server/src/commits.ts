import { execFileSync } from 'child_process';
import fs from 'fs';

export interface CommitItem {
    hash: string;
    message: string;
    author: string;
    date: string;
}

export function getLocalCommits(rootPath: string, limit = 20): CommitItem[] {
    if (!fs.existsSync(rootPath)) return [];

    try {
        const output = execFileSync(
            'git',
            ['log', `-n`, String(limit), '--pretty=format:%h|%s|%an|%ad', '--date=short'],
            { cwd: rootPath, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }
        );

        return output
            .split('\n')
            .filter(Boolean)
            .map((line) => {
                const [hash = '', message = '', author = '', date = ''] = line.split('|');
                return { hash, message, author, date };
            });
    } catch {
        return [];
    }
}

export async function getGithubCommits(repoFullName: string, limit = 20): Promise<CommitItem[]> {
    const token = process.env.GITHUB_TOKEN?.trim();
    const headers: Record<string, string> = {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'CIMA-Local-App',
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(
        `https://api.github.com/repos/${repoFullName}/commits?per_page=${limit}`,
        { headers }
    );
    if (!res.ok) return [];

    const data = (await res.json()) as any[];
    return data.map((c) => ({
        hash: String(c.sha || '').slice(0, 7),
        message: String(c.commit?.message || '').split('\n')[0] ?? '',
        author: String(c.commit?.author?.name || ''),
        date: String(c.commit?.author?.date || '').slice(0, 10),
    }));
}

export interface GitStatusInfo {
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

export function getGitStatus(rootPath: string): GitStatusInfo {
    if (!rootPath || !fs.existsSync(rootPath)) {
        return { isRepo: false, branch: '', hasRemote: false, changedFiles: 0, filesPreview: [] };
    }

    try {
        execFileSync('git', ['rev-parse', '--is-inside-work-tree'], {
            cwd: rootPath,
            encoding: 'utf-8',
            stdio: ['ignore', 'pipe', 'ignore'],
        });
    } catch {
        return { isRepo: false, branch: '', hasRemote: false, changedFiles: 0, filesPreview: [] };
    }

    let branch = 'main';
    try {
        branch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
            cwd: rootPath,
            encoding: 'utf-8',
            stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
    } catch {
        // Mantener fallback
    }

    let hasRemote = false;
    try {
        const remotes = execFileSync('git', ['remote'], {
            cwd: rootPath,
            encoding: 'utf-8',
            stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
        hasRemote = Boolean(remotes);
    } catch {
        hasRemote = false;
    }

    let filesPreview: string[] = [];
    try {
        const statusOut = execFileSync('git', ['status', '--porcelain'], {
            cwd: rootPath,
            encoding: 'utf-8',
            stdio: ['ignore', 'pipe', 'ignore'],
        });
        filesPreview = statusOut
            .split('\n')
            .map((line) => line.trimEnd())
            .filter(Boolean);
    } catch {
        filesPreview = [];
    }

    return {
        isRepo: true,
        branch,
        hasRemote,
        changedFiles: filesPreview.length,
        filesPreview: filesPreview.slice(0, 6),
    };
}

export function commitAndPushLocal(
    rootPath: string,
    message: string,
    push = false
): GitCommitResult {
    const status = getGitStatus(rootPath);
    if (!status.isRepo) {
        return { committed: false, pushed: false, error: 'La carpeta local no es un repositorio Git.' };
    }
    if (status.changedFiles === 0) {
        return { committed: false, pushed: false, error: 'No hay cambios pendientes para commitear.' };
    }

    let hash: string | undefined;
    try {
        execFileSync('git', ['add', '-A'], { cwd: rootPath, encoding: 'utf-8', stdio: 'pipe' });
        execFileSync('git', ['commit', '-m', message], { cwd: rootPath, encoding: 'utf-8', stdio: 'pipe' });
        hash = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
            cwd: rootPath,
            encoding: 'utf-8',
            stdio: 'pipe',
        }).trim();
    } catch (err: any) {
        const stderr = err?.stderr?.toString?.() || err?.message || 'Error al crear el commit';
        return { committed: false, pushed: false, error: stderr.trim() };
    }

    if (push && status.hasRemote) {
        try {
            execFileSync('git', ['push'], { cwd: rootPath, encoding: 'utf-8', stdio: 'pipe' });
            return { committed: true, pushed: true, hash };
        } catch (err: any) {
            const stderr = err?.stderr?.toString?.() || err?.message || 'Error al hacer push';
            return {
                committed: true,
                pushed: false,
                hash,
                error: `Commit ${hash} creado, pero falló git push: ${stderr.trim()}`,
            };
        }
    }

    return { committed: true, pushed: false, hash };
}