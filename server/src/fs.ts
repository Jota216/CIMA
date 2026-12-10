import fs from 'fs';
import path from 'path';

export interface FileNode {
    name: string;
    path: string;
    type: 'dir' | 'file';
    children?: FileNode[];
}

export const IGNORED_NAMES = new Set([
    'node_modules',
    '.git',
    'dist',
    'build',
    'vendor',
    '.next',
    '.vite',
    '.cache',
    'coverage',
    '__pycache__',
    '.venv',
    'venv',
    '.DS_Store',
]);

const MAX_FILE_SIZE = 512 * 1024; // 512 KB
const MAX_DEPTH = 6;

export function buildFileTree(rootPath: string, currentPath = rootPath, depth = 0): FileNode[] {
    if (depth > MAX_DEPTH) return [];

    const entries = fs.readdirSync(currentPath, { withFileTypes: true });
    const nodes: FileNode[] = [];

    for (const entry of entries) {
        if (IGNORED_NAMES.has(entry.name)) continue;

        const fullPath = path.join(currentPath, entry.name);
        const relativePath = path.relative(rootPath, fullPath).replace(/\\/g, '/');

        if (entry.isDirectory()) {
            nodes.push({
                name: entry.name,
                path: relativePath,
                type: 'dir',
                children: buildFileTree(rootPath, fullPath, depth + 1),
            });
        } else if (entry.isFile()) {
            nodes.push({
                name: entry.name,
                path: relativePath,
                type: 'file',
            });
        }
    }

    return nodes.sort((a, b) => {
        if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
        return a.name.localeCompare(b.name);
    });
}

export function readFileSafe(rootPath: string, relativePath: string) {
    const resolvedRoot = path.resolve(rootPath);
    const targetPath = path.resolve(resolvedRoot, relativePath);

    if (!targetPath.startsWith(resolvedRoot)) {
        throw new Error('Acceso denegado fuera de la carpeta del proyecto.');
    }

    if (!fs.existsSync(targetPath) || !fs.statSync(targetPath).isFile()) {
        throw new Error('El archivo no existe.');
    }

    const stats = fs.statSync(targetPath);
    if (stats.size > MAX_FILE_SIZE) {
        return { path: relativePath, size: stats.size, tooLarge: true, binary: false, content: '' };
    }

    const buffer = fs.readFileSync(targetPath);
    const isBinary = buffer.subarray(0, 8000).includes(0);
    if (isBinary) {
        return { path: relativePath, size: stats.size, tooLarge: false, binary: true, content: '' };
    }

    return {
        path: relativePath,
        size: stats.size,
        tooLarge: false,
        binary: false,
        content: buffer.toString('utf-8'),
    };
}