import fs from 'fs';
import path from 'path';
import { IGNORED_NAMES } from './fs.js';

export interface GraphNode {
    id: string;
    name: string;
    group: string; // carpeta principal o extensión
}

export interface GraphLink {
    source: string;
    target: string;
}

const CODE_EXTENSIONS = new Set([
    '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
    '.py', '.php', '.css', '.scss', '.vue', '.svelte',
]);

const RESOLVE_EXTS = [
    '', '.ts', '.tsx', '.js', '.jsx', '.css', '.scss', '.php', '.py',
    '/index.ts', '/index.tsx', '/index.js', '/index.jsx',
];

function collectCodeFiles(rootPath: string, currentPath = rootPath, depth = 0, acc: string[] = []): string[] {
    if (depth > 6 || acc.length >= 250) return acc;

    const entries = fs.readdirSync(currentPath, { withFileTypes: true });
    for (const entry of entries) {
        if (IGNORED_NAMES.has(entry.name)) continue;
        const fullPath = path.join(currentPath, entry.name);

        if (entry.isDirectory()) {
            collectCodeFiles(rootPath, fullPath, depth + 1, acc);
        } else if (entry.isFile()) {
            const ext = path.extname(entry.name).toLowerCase();
            if (CODE_EXTENSIONS.has(ext)) {
                const rel = path.relative(rootPath, fullPath).replace(/\\/g, '/');
                acc.push(rel);
            }
        }
    }
    return acc;
}

function extractImports(content: string): string[] {
    const results: string[] = [];
    const patterns = [
        /(?:import|export)\s+(?:[\s\S]*?from\s+)?['"]([^'"]+)['"]/g,
        /require\(\s*['"]([^'"]+)['"]\s*\)/g,
        /(?:include|include_once|require|require_once)\s*\(?\s*['"]([^'"]+)['"]\s*\)?/g,
    ];

    for (const regex of patterns) {
        let match: RegExpExecArray | null;
        while ((match = regex.exec(content)) !== null) {
            const target = match[1];
            if (target) results.push(target);
        }
    }
    return results;
}

export function buildDependencyGraph(rootPath: string): { nodes: GraphNode[]; links: GraphLink[] } {
    const files = collectCodeFiles(rootPath);
    const fileSet = new Set(files);

    const nodes: GraphNode[] = files.map((rel) => {
        const parts = rel.split('/');
        const name = parts[parts.length - 1] ?? rel;
        const group = parts.length > 1 ? (parts[0] ?? 'root') : 'root';
        return { id: rel, name, group };
    });

    const links: GraphLink[] = [];
    const seenLinks = new Set<string>();

    for (const rel of files) {
        const fullPath = path.join(rootPath, rel);
        let content = '';
        try {
            const stat = fs.statSync(fullPath);
            if (stat.size > 256 * 1024) continue;
            content = fs.readFileSync(fullPath, 'utf-8');
        } catch {
            continue;
        }

        const dir = path.posix.dirname(rel);
        const rawImports = extractImports(content);

        for (const raw of rawImports) {
            // Solo resolvemos rutas relativas (ej: ./api, ../components/X)
            if (!raw.startsWith('.')) continue;

            // Quitar .js cuando TS importa ESM como './fs.js' -> './fs.ts'
            const cleaned = raw.replace(/\.(js|jsx|mjs|cjs)$/, '');
            const baseCandidate = path.posix.normalize(dir === '.' ? cleaned : `${dir}/${cleaned}`);

            let resolved: string | null = null;
            for (const ext of RESOLVE_EXTS) {
                const candidate = `${baseCandidate}${ext}`;
                if (fileSet.has(candidate)) {
                    resolved = candidate;
                    break;
                }
            }

            if (resolved && resolved !== rel) {
                const key = `${rel}->${resolved}`;
                if (!seenLinks.has(key)) {
                    seenLinks.add(key);
                    links.push({ source: rel, target: resolved });
                }
            }
        }
    }

    return { nodes, links };
}