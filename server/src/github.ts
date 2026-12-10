import { IGNORED_NAMES, type FileNode } from './fs.js';

const GH_API = 'https://api.github.com';
const MAX_FILE_SIZE = 512 * 1024;

function getHeaders() {
    const token = process.env.GITHUB_TOKEN?.trim();
    const headers: Record<string, string> = {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'CIMA-Local-App',
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
}

export function hasGithubToken() {
    return Boolean(process.env.GITHUB_TOKEN?.trim());
}

export async function listUserRepos() {
    if (!hasGithubToken()) return [];

    const res = await fetch(`${GH_API}/user/repos?sort=updated&per_page=100`, {
        headers: getHeaders(),
    });
    if (!res.ok) throw new Error(`GitHub error (${res.status}): verifica tu GITHUB_TOKEN`);

    const data = (await res.json()) as any[];
    return data.map((r) => ({
        full_name: r.full_name as string,
        private: Boolean(r.private),
        default_branch: r.default_branch as string,
    }));
}

function sortTree(nodes: FileNode[]): FileNode[] {
    nodes.sort((a, b) => {
        if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
        return a.name.localeCompare(b.name);
    });
    for (const n of nodes) {
        if (n.children) sortTree(n.children);
    }
    return nodes;
}

export async function buildGithubTree(repoFullName: string): Promise<FileNode[]> {
    const repoRes = await fetch(`${GH_API}/repos/${repoFullName}`, { headers: getHeaders() });
    if (!repoRes.ok) {
        throw new Error(`No se pudo acceder al repo "${repoFullName}" (${repoRes.status})`);
    }
    const repoData = (await repoRes.json()) as { default_branch: string };

    const treeRes = await fetch(
        `${GH_API}/repos/${repoFullName}/git/trees/${repoData.default_branch}?recursive=1`,
        { headers: getHeaders() }
    );
    if (!treeRes.ok) throw new Error(`Error al leer el árbol de GitHub (${treeRes.status})`);

    const treeData = (await treeRes.json()) as {
        tree: { path: string; type: 'blob' | 'tree' }[];
    };

    const root: FileNode[] = [];
    const dirMap = new Map<string, FileNode>();

    for (const item of treeData.tree) {
        const parts = item.path.split('/');
        if (parts.some((p) => IGNORED_NAMES.has(p))) continue;

        const name = parts[parts.length - 1] ?? item.path;
        const parentPath = parts.slice(0, -1).join('/');

        const node: FileNode =
            item.type === 'tree'
                ? { name, path: item.path, type: 'dir', children: [] }
                : { name, path: item.path, type: 'file' };

        if (item.type === 'tree') dirMap.set(item.path, node);

        if (!parentPath) {
            root.push(node);
        } else {
            const parent = dirMap.get(parentPath);
            if (parent?.children) parent.children.push(node);
        }
    }

    return sortTree(root);
}

export async function readGithubFile(repoFullName: string, filePath: string) {
    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
    const res = await fetch(`${GH_API}/repos/${repoFullName}/contents/${encodedPath}`, {
        headers: getHeaders(),
    });
    if (!res.ok) throw new Error(`No se pudo leer el archivo en GitHub (${res.status})`);

    const data = (await res.json()) as {
        size: number;
        content?: string;
        encoding?: string;
    };

    if (data.size > MAX_FILE_SIZE) {
        return { path: filePath, size: data.size, tooLarge: true, binary: false, content: '' };
    }

    const buffer = Buffer.from(data.content || '', 'base64');
    const isBinary = buffer.subarray(0, 8000).includes(0);
    if (isBinary) {
        return { path: filePath, size: data.size, tooLarge: false, binary: true, content: '' };
    }

    return {
        path: filePath,
        size: data.size,
        tooLarge: false,
        binary: false,
        content: buffer.toString('utf-8'),
    };
}