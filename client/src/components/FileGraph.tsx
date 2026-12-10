import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    ArrowLeft,
    ChevronDown,
    ChevronRight,
    Crosshair,
    FileCode2,
    Folder,
    FolderOpen,
    Maximize2,
    Network,
    RefreshCw,
    Search,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';
import { api, type GraphLink, type GraphNode, type Project } from '../lib/api';
import { useI18n } from '../lib/i18n';

interface SimNode extends GraphNode {
    x: number;
    y: number;
    vx: number;
    vy: number;
    degree: number;
    color: string;
}

interface TreeEntry {
    name: string;
    path: string;
    type: 'dir' | 'file';
    children?: TreeEntry[];
}

const GROUP_COLORS = [
    '#22d3ee',
    '#c084fc',
    '#f472b6',
    '#60a5fa',
    '#facc15',
    '#4ade80',
    '#fb923c',
];

function buildTreeFromNodes(nodes: GraphNode[]): TreeEntry[] {
    const root: TreeEntry[] = [];
    const dirMap = new Map<string, TreeEntry>();

    for (const n of nodes) {
        const parts = n.id.split('/');
        let currentList = root;
        let accPath = '';

        for (let i = 0; i < parts.length; i++) {
            const part = parts[i] ?? '';
            accPath = accPath ? `${accPath}/${part}` : part;
            const isFile = i === parts.length - 1;

            if (isFile) {
                currentList.push({ name: part, path: n.id, type: 'file' });
            } else {
                let dir = dirMap.get(accPath);
                if (!dir) {
                    dir = { name: part, path: accPath, type: 'dir', children: [] };
                    dirMap.set(accPath, dir);
                    currentList.push(dir);
                }
                currentList = dir.children!;
            }
        }
    }

    const sortRec = (list: TreeEntry[]) => {
        list.sort((a, b) => {
            if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
            return a.name.localeCompare(b.name);
        });
        for (const item of list) {
            if (item.children) sortRec(item.children);
        }
    };
    sortRec(root);
    return root;
}

function SidebarTreeItem({
    entry,
    depth,
    selectedId,
    onSelect,
}: {
    entry: TreeEntry;
    depth: number;
    selectedId: string | null;
    onSelect: (id: string) => void;
}) {
    const [open, setOpen] = useState(depth < 2);

    if (entry.type === 'dir') {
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
                    <span className="truncate">{entry.name}</span>
                </button>
                {open &&
                    entry.children?.map((child) => (
                        <SidebarTreeItem
                            key={child.path}
                            entry={child}
                            depth={depth + 1}
                            selectedId={selectedId}
                            onSelect={onSelect}
                        />
                    ))}
            </div>
        );
    }

    const active = selectedId === entry.path;
    return (
        <button
            onClick={() => onSelect(entry.path)}
            style={{ paddingLeft: `${depth * 14 + 26}px` }}
            className={`w-full flex items-center gap-2 py-1.5 pr-2 rounded-lg text-xs transition text-left ${
                active
                    ? 'cima-active-pill text-white'
                    : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100 border border-transparent'
            }`}
        >
            <FileCode2 className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            <span className="truncate font-mono">{entry.name}</span>
        </button>
    );
}

function GraphCanvas({
    nodes,
    links,
    selectedId,
    onSelectNode,
    fullscreen,
    zoomCommand,
}: {
    nodes: GraphNode[];
    links: GraphLink[];
    selectedId: string | null;
    onSelectNode: (id: string | null) => void;
    fullscreen: boolean;
    zoomCommand: { type: 'in' | 'out' | 'reset'; seq: number };
}) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [hovered, setHovered] = useState<string | null>(null);
    const selectedRef = useRef<string | null>(selectedId);
    const viewRef = useRef({ x: 0, y: 0, scale: 1 });

    useEffect(() => {
        selectedRef.current = selectedId;
    }, [selectedId]);

    useEffect(() => {
        if (zoomCommand.seq === 0) return;
        if (zoomCommand.type === 'in') {
            viewRef.current.scale = Math.min(3, viewRef.current.scale * 1.2);
        } else if (zoomCommand.type === 'out') {
            viewRef.current.scale = Math.max(0.35, viewRef.current.scale / 1.2);
        } else {
            viewRef.current = { x: 0, y: 0, scale: 1 };
        }
    }, [zoomCommand]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || nodes.length === 0) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        viewRef.current = { x: 0, y: 0, scale: 1 };

        const dpr = window.devicePixelRatio || 1;
        const width = canvas.clientWidth || (fullscreen ? window.innerWidth - 300 : 340);
        const height = canvas.clientHeight || (fullscreen ? window.innerHeight - 64 : 250);
        canvas.width = width * dpr;
        canvas.height = height * dpr;

        const degreeMap = new Map<string, number>();
        for (const l of links) {
            degreeMap.set(l.source, (degreeMap.get(l.source) || 0) + 1);
            degreeMap.set(l.target, (degreeMap.get(l.target) || 0) + 1);
        }

        const groups = Array.from(new Set(nodes.map((n) => n.group)));
        const groupColor = new Map(
            groups.map((g, i) => [g, GROUP_COLORS[i % GROUP_COLORS.length] ?? '#ef4444'])
        );

        const simNodes: SimNode[] = nodes.map((n, i) => {
            const angle = (i / Math.max(nodes.length, 1)) * Math.PI * 2;
            const radius = Math.min(width, height) * (fullscreen ? 0.28 : 0.32);
            return {
                ...n,
                x: width / 2 + Math.cos(angle) * radius + (Math.random() - 0.5) * 24,
                y: height / 2 + Math.sin(angle) * radius + (Math.random() - 0.5) * 24,
                vx: 0,
                vy: 0,
                degree: degreeMap.get(n.id) || 0,
                color: groupColor.get(n.group) || '#ef4444',
            };
        });

        const nodeMap = new Map(simNodes.map((n) => [n.id, n]));
        let dragged: SimNode | null = null;
        let isPanning = false;
        let panStart = { x: 0, y: 0 };
        let hoveredNode: SimNode | null = null;
        let animId = 0;

        const toWorld = (clientX: number, clientY: number) => {
            const rect = canvas.getBoundingClientRect();
            const sx = clientX - rect.left;
            const sy = clientY - rect.top;
            const v = viewRef.current;
            return {
                sx,
                sy,
                wx: (sx - width / 2 - v.x) / v.scale + width / 2,
                wy: (sy - height / 2 - v.y) / v.scale + height / 2,
            };
        };

        const findNode = (wx: number, wy: number) => {
            for (let i = simNodes.length - 1; i >= 0; i--) {
                const n = simNodes[i];
                if (!n) continue;
                const r = Math.min(9, (fullscreen ? 4.5 : 3.5) + n.degree * 0.7) + 5;
                if (Math.hypot(n.x - wx, n.y - wy) <= r) return n;
            }
            return null;
        };

        const onDown = (e: MouseEvent) => {
            const p = toWorld(e.clientX, e.clientY);
            const hit = findNode(p.wx, p.wy);
            if (hit) {
                dragged = hit;
                onSelectNode(hit.id);
            } else {
                isPanning = true;
                panStart = { x: e.clientX - viewRef.current.x, y: e.clientY - viewRef.current.y };
                onSelectNode(null);
            }
        };

        const onMove = (e: MouseEvent) => {
            if (dragged) {
                const p = toWorld(e.clientX, e.clientY);
                dragged.x = p.wx;
                dragged.y = p.wy;
                dragged.vx = 0;
                dragged.vy = 0;
            } else if (isPanning) {
                viewRef.current.x = e.clientX - panStart.x;
                viewRef.current.y = e.clientY - panStart.y;
            } else {
                const p = toWorld(e.clientX, e.clientY);
                hoveredNode = findNode(p.wx, p.wy);
                setHovered(hoveredNode ? hoveredNode.id : null);
                canvas.style.cursor = hoveredNode ? 'pointer' : 'grab';
            }
        };

        const onUp = () => {
            dragged = null;
            isPanning = false;
        };

        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.12 : 0.89;
            viewRef.current.scale = Math.max(0.35, Math.min(3, viewRef.current.scale * factor));
        };

        canvas.addEventListener('mousedown', onDown);
        canvas.addEventListener('wheel', onWheel, { passive: false });
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);

        const repulsion = fullscreen ? 520 : 260;
        const linkDist = fullscreen ? 85 : 55;

        const tick = () => {
            for (let i = 0; i < simNodes.length; i++) {
                const a = simNodes[i]!;
                for (let j = i + 1; j < simNodes.length; j++) {
                    const b = simNodes[j]!;
                    const dx = b.x - a.x;
                    const dy = b.y - a.y;
                    const dist = Math.hypot(dx, dy) || 1;
                    const force = repulsion / (dist * dist);
                    const fx = (dx / dist) * force;
                    const fy = (dy / dist) * force;
                    a.vx -= fx;
                    a.vy -= fy;
                    b.vx += fx;
                    b.vy += fy;
                }
            }

            for (const l of links) {
                const a = nodeMap.get(l.source);
                const b = nodeMap.get(l.target);
                if (!a || !b) continue;
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const dist = Math.hypot(dx, dy) || 1;
                const force = (dist - linkDist) * 0.015;
                const fx = (dx / dist) * force;
                const fy = (dy / dist) * force;
                a.vx += fx;
                a.vy += fy;
                b.vx -= fx;
                b.vy -= fy;
            }

            for (const n of simNodes) {
                if (n === dragged) continue;
                n.vx += (width / 2 - n.x) * 0.004;
                n.vy += (height / 2 - n.y) * 0.004;
                n.vx *= 0.85;
                n.vy *= 0.85;
                n.x += n.vx;
                n.y += n.vy;
            }

            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, width, height);

            const v = viewRef.current;
            ctx.save();
            ctx.translate(width / 2 + v.x, height / 2 + v.y);
            ctx.scale(v.scale, v.scale);
            ctx.translate(-width / 2, -height / 2);

            const focusId = hoveredNode?.id || selectedRef.current;

            for (const l of links) {
                const a = nodeMap.get(l.source);
                const b = nodeMap.get(l.target);
                if (!a || !b) continue;
                const isHot = focusId && (focusId === a.id || focusId === b.id);
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.strokeStyle = isHot
                    ? 'rgba(103, 232, 249, 0.95)'
                    : focusId
                        ? 'rgba(167, 139, 250, 0.18)'
                        : 'rgba(167, 139, 250, 0.55)';
                ctx.lineWidth = isHot ? 2 : 1.2;
                ctx.stroke();
            }

            for (const n of simNodes) {
                const r = Math.min(9, (fullscreen ? 4.5 : 3.5) + n.degree * 0.65);
                const isFocus = focusId === n.id;

                ctx.save();
                if (isFocus) {
                    ctx.shadowColor = '#67e8f9';
                    ctx.shadowBlur = 12;
                }
                ctx.beginPath();
                ctx.arc(n.x, n.y, isFocus ? r + 2.5 : r, 0, Math.PI * 2);
                ctx.fillStyle = isFocus
                    ? '#ffffff'
                    : n.degree > 0
                        ? n.color
                        : '#94a3b8';
                ctx.fill();
                ctx.restore();

                if (isFocus || (fullscreen && n.degree >= 2) || (!fullscreen && n.degree >= 3)) {
                    ctx.font = `${fullscreen ? 11 : 10}px ui-monospace, SFMono-Regular, monospace`;
                    ctx.fillStyle = isFocus ? '#ffffff' : 'rgba(241, 245, 249, 0.9)';
                    ctx.fillText(n.name, n.x + r + 5, n.y + 3);
                }
            }

            ctx.restore();
            animId = requestAnimationFrame(tick);
        };

        animId = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(animId);
            canvas.removeEventListener('mousedown', onDown);
            canvas.removeEventListener('wheel', onWheel);
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
    }, [nodes, links, fullscreen]);

    const activeLabel = hovered || selectedId;

    return (
        <div className="relative w-full h-full">
            <canvas ref={canvasRef} className="w-full h-full block" />
            {activeLabel && (
                <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-lg glass-modal cima-accent-text text-[11px] font-mono max-w-[75%] truncate pointer-events-none">
                    {activeLabel}
                </div>
            )}
        </div>
    );
}

export default function FileGraph({ project }: { project: Project }) {
    const { t } = useI18n();
    const [nodes, setNodes] = useState<GraphNode[]>([]);
    const [links, setLinks] = useState<GraphLink[]>([]);
    const [configured, setConfigured] = useState(false);
    const [loading, setLoading] = useState(false);
    const [fullscreen, setFullscreen] = useState(false);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [fileSearch, setFileSearch] = useState('');
    const [zoomCommand, setZoomCommand] = useState<{ type: 'in' | 'out' | 'reset'; seq: number }>({
        type: 'reset',
        seq: 0,
    });

    const loadGraph = async () => {
        setLoading(true);
        try {
            const data = await api.getProjectGraph(project.id);
            setConfigured(Boolean(data.configured));
            setNodes(data.nodes || []);
            setLinks(data.links || []);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setSelectedId(null);
        loadGraph();
    }, [project.id, project.local_path]);

    useEffect(() => {
        if (!fullscreen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setFullscreen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [fullscreen]);

    const filteredNodes = useMemo(() => {
        if (!fileSearch.trim()) return nodes;
        const q = fileSearch.toLowerCase();
        return nodes.filter((n) => n.id.toLowerCase().includes(q));
    }, [nodes, fileSearch]);

    const treeEntries = useMemo(() => buildTreeFromNodes(filteredNodes), [filteredNodes]);

    return (
        <>
            <div className="p-4 rounded-3xl glass-card flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <Network className="w-4 h-4 cima-accent-icon shrink-0" />
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-200 truncate">
                            {t.graph.title}
                        </h2>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                        {configured && (
                            <span className="text-[10px] font-mono text-zinc-400 mr-1">
                                {nodes.length} · {links.length}
                            </span>
                        )}
                        <motion.button
                            whileTap={{ scale: 0.94 }}
                            onClick={loadGraph}
                            title={t.graph.reloadTitle}
                            className="p-1.5 rounded-lg glass-pill text-zinc-400 hover:text-white"
                        >
                            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                        </motion.button>
                        {configured && nodes.length > 0 && (
                            <motion.button
                                whileTap={{ scale: 0.94 }}
                                onClick={() => setFullscreen(true)}
                                title={t.graph.fullscreenTitle}
                                className="p-1.5 rounded-lg cima-accent-badge hover:brightness-110 transition"
                            >
                                <Maximize2 className="w-3 h-3" />
                            </motion.button>
                        )}
                    </div>
                </div>

                <div className="relative h-[250px] rounded-2xl glass-inset overflow-hidden">
                    {!configured ? (
                        <div className="h-full flex items-center justify-center text-center px-5 text-xs text-zinc-500">
                            {t.graph.emptyPrompt}
                        </div>
                    ) : nodes.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-xs text-zinc-500">
                            {t.graph.noCodeFiles}
                        </div>
                    ) : (
                        <GraphCanvas
                            nodes={nodes}
                            links={links}
                            selectedId={selectedId}
                            onSelectNode={setSelectedId}
                            fullscreen={false}
                            zoomCommand={{ type: 'reset', seq: 0 }}
                        />
                    )}
                </div>
            </div>

            <AnimatePresence>
                {fullscreen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        style={{ background: 'rgba(var(--cima-tint-rgb), var(--cima-bg-opacity))' }}
                        className="fixed inset-0 z-50 backdrop-blur-2xl flex flex-col overflow-hidden"
                    >
                        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
                            <div
                                className="absolute -top-36 -left-32 w-[480px] h-[480px] rounded-full blur-[120px] opacity-[0.14]"
                                style={{ backgroundColor: 'rgb(var(--cima-accent-rgb))' }}
                            />
                            <div
                                className="absolute -bottom-36 -right-28 w-[460px] h-[460px] rounded-full blur-[120px] opacity-[0.12]"
                                style={{ backgroundColor: 'rgb(var(--cima-accent-soft-rgb))' }}
                            />
                        </div>

                        <header className="h-14 glass-header px-4 flex items-center justify-between shrink-0 relative z-10">
                            <div className="flex items-center gap-3">
                                <motion.button
                                    whileTap={{ scale: 0.96 }}
                                    onClick={() => setFullscreen(false)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-pill text-xs text-zinc-200 hover:text-white"
                                >
                                    <ArrowLeft className="w-3.5 h-3.5 cima-accent-icon" />
                                    {t.graph.backToProject}
                                </motion.button>
                                <div className="h-4 w-px bg-white/10" />
                                <div className="flex items-center gap-2">
                                    <Network className="w-4 h-4 cima-accent-icon" />
                                    <span className="text-sm font-semibold text-white">{project.name}</span>
                                    <span className="text-xs font-mono px-2 py-0.5 rounded-full cima-accent-badge">
                                        {project.version}
                                    </span>
                                </div>
                            </div>

                            <div className="flex items-center gap-3 text-xs font-mono text-zinc-400">
                                <span>
                                    {nodes.length} {t.graph.nodes}
                                </span>
                                <span className="text-zinc-700">•</span>
                                <span>
                                    {links.length} {t.graph.links}
                                </span>
                                <kbd className="px-1.5 py-0.5 rounded cima-kbd text-[10px]">
                                    ESC
                                </kbd>
                            </div>
                        </header>

                        <div className="flex-1 flex overflow-hidden relative z-10">
                            <aside className="w-72 m-3 mr-0 rounded-2xl glass-shell flex flex-col shrink-0 p-3 gap-2.5">
                                <div className="flex items-center justify-between px-1">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                                        {t.graph.explorer}
                                    </span>
                                    {selectedId && (
                                        <button
                                            onClick={() => setSelectedId(null)}
                                            className="text-[11px] cima-accent-text hover:opacity-80 transition"
                                        >
                                            {t.graph.deselect}
                                        </button>
                                    )}
                                </div>

                                <div className="relative">
                                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        value={fileSearch}
                                        onChange={(e) => setFileSearch(e.target.value)}
                                        placeholder={t.graph.searchPlaceholder}
                                        className="w-full pl-8 pr-3 py-1.5 rounded-xl glass-input text-xs"
                                    />
                                </div>

                                <div className="flex-1 overflow-y-auto space-y-0.5 pr-1">
                                    {treeEntries.length ? (
                                        treeEntries.map((entry) => (
                                            <SidebarTreeItem
                                                key={entry.path}
                                                entry={entry}
                                                depth={0}
                                                selectedId={selectedId}
                                                onSelect={(id) => setSelectedId(id)}
                                            />
                                        ))
                                    ) : (
                                        <p className="text-xs text-zinc-500 text-center py-6">
                                            {t.graph.noMatches}
                                        </p>
                                    )}
                                </div>

                                <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-[10px] font-mono text-zinc-500 px-1">
                                    <span>
                                        {filteredNodes.length} {t.graph.filesCount}
                                    </span>
                                    <span>
                                        {links.length} {t.graph.connectionsCount}
                                    </span>
                                </div>
                            </aside>

                            <div className="flex-1 relative overflow-hidden">
                                <GraphCanvas
                                    nodes={nodes}
                                    links={links}
                                    selectedId={selectedId}
                                    onSelectNode={setSelectedId}
                                    fullscreen={true}
                                    zoomCommand={zoomCommand}
                                />

                                <div className="absolute bottom-4 right-4 flex flex-col gap-1.5 p-1.5 rounded-2xl glass-shell">
                                    <motion.button
                                        whileTap={{ scale: 0.92 }}
                                        onClick={() => setZoomCommand((z) => ({ type: 'in', seq: z.seq + 1 }))}
                                        title={t.graph.zoomIn}
                                        className="p-2 rounded-xl text-zinc-300 hover:text-white hover:bg-white/[0.08] transition"
                                    >
                                        <ZoomIn className="w-4 h-4" />
                                    </motion.button>
                                    <motion.button
                                        whileTap={{ scale: 0.92 }}
                                        onClick={() => setZoomCommand((z) => ({ type: 'out', seq: z.seq + 1 }))}
                                        title={t.graph.zoomOut}
                                        className="p-2 rounded-xl text-zinc-300 hover:text-white hover:bg-white/[0.08] transition"
                                    >
                                        <ZoomOut className="w-4 h-4" />
                                    </motion.button>
                                    <motion.button
                                        whileTap={{ scale: 0.92 }}
                                        onClick={() => setZoomCommand((z) => ({ type: 'reset', seq: z.seq + 1 }))}
                                        title={t.graph.centerView}
                                        className="p-2 rounded-xl text-zinc-300 hover:text-white hover:bg-white/[0.08] transition"
                                    >
                                        <Crosshair className="w-4 h-4" />
                                    </motion.button>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
