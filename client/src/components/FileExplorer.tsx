import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
    ChevronDown,
    ChevronRight,
    Copy,
    Check,
    FileCode2,
    Folder,
    FolderOpen,
    GitBranch,
    HardDrive,
    RefreshCw,
    Save,
} from 'lucide-react';
import {
    api,
    type FileNode,
    type FilePreview,
    type GithubRepo,
    type Project,
} from '../lib/api';
import { useI18n } from '../lib/i18n';
import { SPRING_TACTILE } from '../lib/motion';
import hljs from 'highlight.js';
import 'highlight.js/styles/atom-one-dark.css';

interface Props {
    project: Project;
    mode: 'local' | 'github';
    onUpdated: () => Promise<void>;
}

function highlightCode(code: string, filePath: string): string {
    const ext = filePath.split('.').pop()?.toLowerCase() || '';
    const langMap: Record<string, string> = {
        ts: 'typescript',
        tsx: 'typescript',
        js: 'javascript',
        jsx: 'javascript',
        json: 'json',
        css: 'css',
        scss: 'scss',
        html: 'xml',
        xml: 'xml',
        php: 'php',
        py: 'python',
        sql: 'sql',
        md: 'markdown',
        sh: 'bash',
        yml: 'yaml',
        yaml: 'yaml',
    };
    const lang = langMap[ext];
    try {
        if (lang && hljs.getLanguage(lang)) {
            return hljs.highlight(code, { language: lang }).value;
        }
        return hljs.highlightAuto(code).value;
    } catch {
        return code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
}

function TreeItem({
    node,
    depth,
    selectedPath,
    onSelect,
}: {
    node: FileNode;
    depth: number;
    selectedPath: string | null;
    onSelect: (path: string) => void;
}) {
    const [open, setOpen] = useState(depth < 1);

    if (node.type === 'dir') {
        return (
            <div>
                <button
                    onClick={() => setOpen((v) => !v)}
                    style={{ paddingLeft: `${depth * 14 + 8}px` }}
                    className="w-full flex items-center gap-1.5 py-1.5 pr-2 rounded-lg text-xs text-zinc-300 hover:bg-white/[0.06] hover:text-white transition text-left"
                >
                    {open ? (
                        <ChevronDown className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    )}
                    {open ? (
                        <FolderOpen className="w-3.5 h-3.5 cima-accent-icon shrink-0" />
                    ) : (
                        <Folder className="w-3.5 h-3.5 cima-accent-icon opacity-80 shrink-0" />
                    )}
                    <span className="truncate">{node.name}</span>
                </button>
                {open &&
                    node.children?.map((child) => (
                        <TreeItem
                            key={child.path}
                            node={child}
                            depth={depth + 1}
                            selectedPath={selectedPath}
                            onSelect={onSelect}
                        />
                    ))}
            </div>
        );
    }

    const isSelected = selectedPath === node.path;
    return (
        <button
            onClick={() => onSelect(node.path)}
            style={{ paddingLeft: `${depth * 14 + 26}px` }}
            className={`w-full flex items-center gap-2 py-1.5 pr-2 rounded-lg text-xs transition text-left ${
                isSelected
                    ? 'cima-active-pill text-white'
                    : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100 border border-transparent'
            }`}
        >
            <FileCode2 className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            <span className="truncate font-mono">{node.name}</span>
        </button>
    );
}

export default function FileExplorer({ project, mode, onUpdated }: Props) {
    const { t } = useI18n();
    const [localInput, setLocalInput] = useState(project.local_path || '');
    const [repoInput, setRepoInput] = useState(project.github_repo || '');

    const [repos, setRepos] = useState<GithubRepo[]>([]);
    const [ghConfigured, setGhConfigured] = useState(false);

    const [tree, setTree] = useState<FileNode[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const [selectedPath, setSelectedPath] = useState<string | null>(null);
    const [preview, setPreview] = useState<FilePreview | null>(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        api.getGithubRepos().then((data) => {
            setGhConfigured(data.configured);
            setRepos(data.repos || []);
        });
    }, []);

    useEffect(() => {
        setLocalInput(project.local_path || '');
        setRepoInput(project.github_repo || '');
        setSelectedPath(null);
        setPreview(null);
    }, [project.id, project.local_path, project.github_repo]);

    const fetchTree = async (targetMode = mode) => {
        setLoading(true);
        setError(null);
        setSelectedPath(null);
        setPreview(null);
        const data = await api.getProjectFiles(project.id, targetMode);
        if (data.error) {
            setError(data.error);
            setTree([]);
        } else {
            setTree(data.tree || []);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchTree(mode);
    }, [project.id, project.local_path, project.github_repo, mode]);

    const handleSaveSource = async (e: React.FormEvent) => {
        e.preventDefault();
        if (mode === 'local') {
            await api.updateProject(project.id, { local_path: localInput.trim() });
        } else {
            await api.updateProject(project.id, { github_repo: repoInput.trim() });
        }
        await onUpdated();
    };

    const handleSelectFile = async (relPath: string) => {
        setSelectedPath(relPath);
        const data = await api.getFileContent(project.id, relPath, mode);
        setPreview(data);
    };

    const handleCopy = () => {
        if (!preview?.content) return;
        navigator.clipboard.writeText(preview.content);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

    const isCurrentConfigured =
        mode === 'local' ? Boolean(project.local_path) : Boolean(project.github_repo);

    return (
        <div className="p-5 rounded-3xl glass-card space-y-4">
            {/* Encabezado del modo activo */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
                    {mode === 'local' ? (
                        <>
                            <HardDrive className="w-4 h-4 cima-accent-icon" />
                            <span>{t.explorer.localTitle}</span>
                        </>
                    ) : (
                        <>
                            <GitBranch className="w-4 h-4 cima-accent-icon" />
                            <span>{t.explorer.githubTitle}</span>
                        </>
                    )}
                </div>

                <span className="text-[11px] font-mono text-zinc-400 px-2.5 py-0.5 rounded-full glass-inset truncate max-w-xs">
                    {mode === 'local'
                        ? project.local_path || t.explorer.noLocalFolder
                        : project.github_repo || t.explorer.noGithubRepo}
                </span>
            </div>

            {/* Formulario según modo */}
            <form onSubmit={handleSaveSource} className="flex items-center gap-2">
                {mode === 'local' ? (
                    <input
                        value={localInput}
                        onChange={(e) => setLocalInput(e.target.value)}
                        placeholder={t.explorer.localPlaceholder}
                        className="flex-1 px-3.5 py-2 rounded-xl glass-input text-xs font-mono"
                    />
                ) : ghConfigured && repos.length > 0 ? (
                    <select
                        value={repoInput}
                        onChange={(e) => setRepoInput(e.target.value)}
                        className="flex-1 px-3.5 py-2 rounded-xl glass-input text-xs font-mono"
                    >
                        <option value="">{t.explorer.selectRepoPlaceholder}</option>
                        {repos.map((r) => (
                            <option key={r.full_name} value={r.full_name}>
                                {r.full_name} {r.private ? t.explorer.privateTag : t.explorer.publicTag}
                            </option>
                        ))}
                    </select>
                ) : (
                    <input
                        value={repoInput}
                        onChange={(e) => setRepoInput(e.target.value)}
                        placeholder={t.explorer.githubPlaceholder}
                        className="flex-1 px-3.5 py-2 rounded-xl glass-input text-xs font-mono"
                    />
                )}

                <motion.button
                    type="submit"
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING_TACTILE}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl cima-btn-primary text-xs font-medium"
                >
                    <Save className="w-3.5 h-3.5" />
                    {t.explorer.linkButton}
                </motion.button>
                <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => fetchTree(mode)}
                    title={t.explorer.reloadTree}
                    className="p-2 rounded-xl glass-pill text-zinc-400 hover:text-white"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                </motion.button>
            </form>

            {error && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-500/12 border border-red-500/35 text-xs text-red-200">
                    {error}
                </div>
            )}

            {/* Vista dividida: Árbol + Visor de código */}
            {!isCurrentConfigured ? (
                <p className="text-xs text-zinc-500 py-10 text-center border border-dashed border-white/10 rounded-2xl">
                    {mode === 'local' ? t.explorer.emptyLocal : t.explorer.emptyGithub}
                </p>
            ) : (
                <div className="grid grid-cols-12 gap-3 h-[460px]">
                    <div className="col-span-4 rounded-2xl glass-inset p-2 overflow-y-auto">
                        {loading ? (
                            <p className="text-xs text-zinc-500 p-3">{t.explorer.loadingFiles}</p>
                        ) : tree.length ? (
                            tree.map((node) => (
                                <TreeItem
                                    key={node.path}
                                    node={node}
                                    depth={0}
                                    selectedPath={selectedPath}
                                    onSelect={handleSelectFile}
                                />
                            ))
                        ) : (
                            <p className="text-xs text-zinc-500 p-3">{t.explorer.noVisibleFiles}</p>
                        )}
                    </div>

                    <div className="col-span-8 rounded-2xl glass-inset flex flex-col overflow-hidden">
                        {preview ? (
                            <>
                                <div className="px-3.5 py-2 border-b border-white/[0.08] bg-white/[0.03] flex items-center justify-between shrink-0">
                                    <span className="text-xs font-mono text-zinc-200 truncate">{preview.path}</span>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <span className="text-[11px] font-mono text-zinc-400">
                                            {(preview.size / 1024).toFixed(1)} KB
                                        </span>
                                        {!preview.binary && !preview.tooLarge && (
                                            <motion.button
                                                whileTap={{ scale: 0.95 }}
                                                onClick={handleCopy}
                                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg glass-pill text-[11px] text-zinc-200 hover:text-white"
                                            >
                                                {copied ? (
                                                    <Check className="w-3 h-3 text-emerald-400" />
                                                ) : (
                                                    <Copy className="w-3 h-3" />
                                                )}
                                                {copied ? t.explorer.copied : t.explorer.copy}
                                            </motion.button>
                                        )}
                                    </div>
                                </div>

                                <div className="flex-1 overflow-auto p-3">
                                    {preview.binary ? (
                                        <p className="text-xs text-zinc-500 p-2">{t.explorer.binaryFile}</p>
                                    ) : preview.tooLarge ? (
                                        <p className="text-xs text-zinc-500 p-2">{t.explorer.tooLarge}</p>
                                    ) : (
                                        <pre className="p-4 text-xs font-mono leading-relaxed overflow-auto h-full rounded-xl bg-[#13161d]/90 border border-white/[0.05] text-zinc-200">
                                            <code
                                                className="hljs !bg-transparent !p-0"
                                                dangerouslySetInnerHTML={{
                                                    __html: highlightCode(preview.content, preview.path),
                                                }}
                                            />
                                        </pre>
                                    )}
                                </div>
                            </>
                        ) : (
                            <div className="h-full flex items-center justify-center text-xs text-zinc-500">
                                {t.explorer.selectFilePrompt}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
