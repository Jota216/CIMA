import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  Plus,
  Keyboard,
  Settings,
  CheckCircle2,
  Circle,
  Trash2,
  HardDrive,
  GitBranch,
  Sparkles,
  BookOpen,
  ChevronDown,
  X,
  StickyNote,
  Rocket,
  Pencil,
  Check,
  Copy,
  Terminal,
  FolderOpen,
  GitCommitHorizontal,
  Calendar,
} from 'lucide-react';
import {
  api,
  API_URL,
  getCustomIconUrl,
  type CimaSettings,
  type DashboardWidgetItem,
  type GitStatus,
  type NoteType,
  type Project,
  type ProjectStatus,
} from './lib/api';
import { I18nProvider, useI18n } from './lib/i18n';
import {
  AI_AGENT_PRESETS,
  DEFAULT_SETTINGS,
  applySettingsToDom,
  getIdeDisplayName,
  resolveEffectiveAiAgent,
} from './lib/settings';
import {
  SPRING_SNAPPY,
  SPRING_TACTILE,
  dropdownVariants,
  modalBackdropVariants,
  modalPanelVariants,
  staggerContainer,
  staggerItem,
  viewVariants,
} from './lib/motion';
import FileExplorer from './components/FileExplorer';
import NotebookPanel from './components/NotebookPanel';
import FileGraph from './components/FileGraph';
import ProjectHistory from './components/ProjectHistory';
import DashboardHome from './components/DashboardHome';
import SettingsModal from './components/SettingsModal';

const STATUS_STYLE: Record<ProjectStatus, { dot: string; badge: string }> = {
  production: {
    dot: 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.85)]',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30 shadow-[0_0_12px_rgba(16,185,129,0.12)]',
  },
  testing: {
    dot: 'bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.85)]',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-400/30 shadow-[0_0_12px_rgba(245,158,11,0.12)]',
  },
  maintenance: {
    dot: 'bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.85)]',
    badge: 'bg-sky-500/15 text-sky-300 border-sky-400/30 shadow-[0_0_12px_rgba(56,189,248,0.15)]',
  },
  finished: {
    dot: 'bg-zinc-200 shadow-[0_0_10px_rgba(255,255,255,0.6)]',
    badge: 'bg-zinc-200/10 text-zinc-200 border-zinc-300/30',
  },
  cancelled: {
    dot: 'bg-red-500/80',
    badge: 'bg-red-500/15 text-red-300 border-red-400/25',
  },
};

const NOTE_TYPE_COLOR: Record<NoteType, string> = {
  improvement: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/25',
  bug: 'text-red-300 bg-red-500/15 border-red-400/25',
  update: 'text-amber-300 bg-amber-500/15 border-amber-400/25',
  general: 'text-zinc-300 bg-zinc-500/15 border-zinc-400/25',
};

const CONVENTIONAL_COMMITS = [
  { type: 'feat', example: 'feat(ui): agregar filtro de estado' },
  { type: 'fix', example: 'fix(graph): mejorar contraste de aristas' },
  { type: 'docs', example: 'docs: actualizar guía de instalación' },
  { type: 'style', example: 'style(files): agregar colores al visor' },
  { type: 'refactor', example: 'refactor(api): limpiar endpoints' },
  { type: 'perf', example: 'perf(db): optimizar consulta de proyectos' },
  { type: 'test', example: 'test(api): validar endpoints de calendario' },
  { type: 'chore', example: 'chore: actualizar dependencias' },
  { type: 'build', example: 'build: actualizar configuración de vite' },
  { type: 'ci', example: 'ci: agregar verificación de tipos' },
] as const;

function bumpVersion(current: string, part: 'patch' | 'minor' | 'major'): string {
  const match = current.match(/^v?(\d+)\.(\d+)\.(\d+)/);
  if (!match) return current;
  let major = Number(match[1]);
  let minor = Number(match[2]);
  let patch = Number(match[3]);
  if (part === 'major') {
    major++;
    minor = 0;
    patch = 0;
  } else if (part === 'minor') {
    minor++;
    patch = 0;
  } else {
    patch++;
  }
  return `v${major}.${minor}.${patch}`;
}

function updateFavicon(url: string) {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (link) {
    link.href = url;
  }
}

interface AppContentProps {
  settings: CimaSettings;
  hasCustomIcon: boolean;
  logoUrl: string;
  onSettingsChange: (
    next: CimaSettings,
    meta?: { hasCustomIcon?: boolean; iconVersion?: number; winIconPath?: string }
  ) => void;
  onResetSettings: () => Promise<void>;
}

function AppContent({
  settings,
  hasCustomIcon,
  logoUrl,
  onSettingsChange,
  onResetSettings,
}: AppContentProps) {
  const { t, statusLabel, noteTypeLabel } = useI18n();

  const [projects, setProjects] = useState<Project[]>([]);
  const [selected, setSelected] = useState<Project | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [activeTab, setActiveTab] = useState<'notes' | 'local' | 'github' | 'notebook'>('notes');
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  const [cmdOpen, setCmdOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [releaseOpen, setReleaseOpen] = useState(false);

  const [isEditingProject, setIsEditingProject] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editAiAgent, setEditAiAgent] = useState('');
  const [copiedCommit, setCopiedCommit] = useState<string | null>(null);

  const [noteText, setNoteText] = useState('');
  const [noteType, setNoteType] = useState<NoteType>('improvement');
  const [noteDeadline, setNoteDeadline] = useState('');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newVersion, setNewVersion] = useState('v0.1.0');
  const [newDeadline, setNewDeadline] = useState('');
  const [newAiAgent, setNewAiAgent] = useState('');

  const [relVersion, setRelVersion] = useState('');
  const [relTitle, setRelTitle] = useState('');
  const [relSummary, setRelSummary] = useState('');
  const [gitStatus, setGitStatus] = useState<GitStatus | null>(null);
  const [doCommit, setDoCommit] = useState(false);
  const [doPush, setDoPush] = useState(false);
  const [releaseLoading, setReleaseLoading] = useState(false);
  const [releaseError, setReleaseError] = useState('');
  const [cheatSheetOpen, setCheatSheetOpen] = useState(false);

  const noteInputRef = useRef<HTMLInputElement>(null);
  const relTitleInputRef = useRef<HTMLInputElement>(null);

  const loadProjects = async (selectId?: number) => {
    const list = await api.getProjects();
    setProjects(list);
    const targetId = selectId !== undefined ? selectId : selected?.id;
    if (targetId) {
      const detail = await api.getProject(targetId);
      setSelected(detail);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    const es = new EventSource(`${API_URL}/lifecycle`);
    const closeStream = () => {
      es.close();
    };
    window.addEventListener('beforeunload', closeStream);
    window.addEventListener('pagehide', closeStream);
    return () => {
      window.removeEventListener('beforeunload', closeStream);
      window.removeEventListener('pagehide', closeStream);
      closeStream();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
        setShortcutsOpen(false);
        setSettingsOpen(false);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setShortcutsOpen(false);
        setSettingsOpen(false);
        setNewProjectOpen(false);
        setReleaseOpen(false);
        setIsEditingProject(false);
      } else if (!isTyping && e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        setSettingsOpen(false);
      } else if (!isTyping && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setActiveTab('notes');
        setTimeout(() => noteInputRef.current?.focus(), 0);
      } else if (!isTyping && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setActiveTab((prev) => (prev === 'local' ? 'notes' : 'local'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectProject = async (id: number) => {
    const detail = await api.getProject(id);
    setSelected(detail);
    setIsEditingProject(false);
    setCmdOpen(false);
  };

  const handleStatusChange = async (status: ProjectStatus) => {
    if (!selected) return;
    await api.updateProject(selected.id, { status });
    await loadProjects(selected.id);
  };

  const startEditProject = () => {
    if (!selected) return;
    setEditName(selected.name);
    setEditDesc(selected.description || '');
    setEditDeadline(selected.deadline || '');
    setEditAiAgent(selected.ai_agent || '');
    setIsEditingProject(true);
  };

  const handleSaveProjectEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !editName.trim()) return;
    await api.updateProject(selected.id, {
      name: editName.trim(),
      description: editDesc.trim(),
      deadline: editDeadline || null,
      ai_agent: editAiAgent,
    });
    setIsEditingProject(false);
    await loadProjects(selected.id);
  };

  const copyCommitPrefix = (prefix: string) => {
    navigator.clipboard.writeText(`${prefix}: `);
    setCopiedCommit(prefix);
    setTimeout(() => setCopiedCommit(null), 1500);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !noteText.trim()) return;
    await api.createNote(selected.id, noteText, noteType, noteDeadline || null);
    setNoteText('');
    setNoteDeadline('');
    await loadProjects(selected.id);
  };

  const handleToggleNote = async (noteId: number, currentDone: number) => {
    if (!selected) return;
    await api.toggleNote(noteId, !currentDone);
    await loadProjects(selected.id);
  };

  const handleDeleteNote = async (noteId: number) => {
    if (!selected) return;
    await api.deleteNote(noteId);
    await loadProjects(selected.id);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = await api.createProject({
      name: newName,
      description: newDesc,
      version: newVersion,
      status: 'testing',
      deadline: newDeadline || null,
      ai_agent: newAiAgent,
    });
    setNewName('');
    setNewDesc('');
    setNewVersion('v0.1.0');
    setNewDeadline('');
    setNewAiAgent('');
    setNewProjectOpen(false);
    await loadProjects(created.id);
  };

  const undocumentedDoneNotes =
    selected?.notes?.filter((n) => n.is_done === 1 && !n.release_id) || [];

  const openReleaseModal = async () => {
    if (!selected) return;
    setRelVersion(bumpVersion(selected.version, 'patch'));
    setRelTitle('');
    setRelSummary('');
    setReleaseError('');
    setCheatSheetOpen(false);
    setDoCommit(false);
    setDoPush(false);
    setGitStatus(null);
    setReleaseOpen(true);

    try {
      const status = await api.getGitStatus(selected.id);
      setGitStatus(status);
      if (status.isRepo && status.changedFiles > 0) {
        setDoCommit(true);
        if (status.hasRemote) setDoPush(true);
      }
    } catch {
      setGitStatus(null);
    }
  };

  const applyCommitTypePrefix = (commitType: string) => {
    setRelTitle((prev) => {
      const trimmed = prev.trimStart();
      const match = trimmed.match(/^[a-z]+(\([^)]*\))?(!)?:\s*(.*)$/i);
      if (match) {
        const scope = match[1] || '';
        const bang = match[2] || '';
        const rest = match[3] || '';
        return `${commitType}${scope}${bang}: ${rest}`;
      }
      return trimmed ? `${commitType}: ${trimmed}` : `${commitType}: `;
    });
    setTimeout(() => relTitleInputRef.current?.focus(), 0);
  };

  const handleDocumentRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !relVersion.trim()) return;
    setReleaseLoading(true);
    setReleaseError('');

    try {
      const res = await api.createRelease(selected.id, {
        version: relVersion.trim(),
        title: relTitle.trim(),
        summary: relSummary.trim(),
        doCommit,
        doPush: doCommit && doPush,
      });

      setHistoryRefreshKey((k) => k + 1);
      await loadProjects(selected.id);

      if (res.gitResult?.error) {
        setReleaseError(res.gitResult.error);
        return;
      }

      setReleaseOpen(false);
    } finally {
      setReleaseLoading(false);
    }
  };

  const filteredProjects = projects.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  const sidebarProjects =
    statusFilter === 'all' ? projects : projects.filter((p) => p.status === statusFilter);

  const projectTabs: {
    id: 'notes' | 'local' | 'github' | 'notebook';
    label: string;
    icon: typeof StickyNote;
  }[] = [
    { id: 'notes', label: t.project.tabs.notes, icon: StickyNote },
    { id: 'local', label: t.project.tabs.local, icon: HardDrive },
    { id: 'github', label: t.project.tabs.github, icon: GitBranch },
    { id: 'notebook', label: t.project.tabs.notebook, icon: Sparkles },
  ];

  return (
    <div
      style={{ background: 'rgba(var(--cima-tint-rgb), var(--cima-bg-opacity))' }}
      className="relative h-screen w-screen text-zinc-100 flex flex-col overflow-hidden transition-colors duration-200"
    >
      {/* Capa atmosférica de resplandores sutiles */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div
          className="absolute -top-40 -left-32 w-[540px] h-[540px] rounded-full blur-[120px] opacity-[0.14]"
          style={{ backgroundColor: 'rgb(var(--cima-accent-rgb))' }}
        />
        <div
          className="absolute -bottom-44 -right-28 w-[520px] h-[520px] rounded-full blur-[120px] opacity-[0.12]"
          style={{ backgroundColor: 'rgb(var(--cima-accent-soft-rgb))' }}
        />
        <div
          className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[420px] h-[280px] rounded-full blur-[120px] opacity-[0.07]"
          style={{ backgroundColor: 'rgb(var(--cima-accent-rgb))' }}
        />
      </div>

      {/* Header flotante translúcido */}
      <header className="h-16 glass-header px-5 flex items-center justify-between shrink-0 relative z-30">
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={() => {
            setSelected(null);
            setIsEditingProject(false);
          }}
          title={t.header.dashboardTitle}
          className="flex items-center gap-3 hover:opacity-90 transition text-left"
        >
          <div
            className="h-10 w-10 rounded-xl overflow-hidden shrink-0"
            style={{
              border: '1px solid rgba(var(--cima-accent-rgb), 0.4)',
              boxShadow: '0 0 18px rgba(var(--cima-accent-rgb), 0.28)',
            }}
          >
            <img
              src={logoUrl}
              alt="CIMA"
              className="h-full w-full object-cover"
            />
          </div>
          <span className="font-semibold tracking-tight text-base text-white">CIMA</span>
          <span className="text-xs text-zinc-400 font-mono">{t.header.localTag}</span>
        </motion.button>

        <motion.button
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.98 }}
          transition={SPRING_TACTILE}
          onClick={() => setCmdOpen(true)}
          className="flex items-center gap-3 px-4 py-1.5 rounded-full glass-pill text-xs text-zinc-300 hover:text-white"
        >
          <Search className="w-3.5 h-3.5 cima-accent-icon" />
          <span>{t.header.searchPlaceholder}</span>
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded-md cima-kbd">
            Ctrl K
          </kbd>
        </motion.button>

        <div className="flex items-center gap-2">
          <motion.button
            whileTap={{ scale: 0.97 }}
            transition={SPRING_TACTILE}
            onClick={() => setNewProjectOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full cima-btn-primary text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.header.newProject}
          </motion.button>

          {/* Dropdown de Atajos + Conventional Commits */}
          <div className="relative">
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                setShortcutsOpen((v) => !v);
                setSettingsOpen(false);
              }}
              title={t.header.shortcutsTooltip}
              className={`p-2 rounded-full transition ${
                shortcutsOpen
                  ? 'cima-active-pill text-white'
                  : 'glass-pill text-zinc-300 hover:text-white'
              }`}
            >
              <Keyboard className="w-4 h-4" />
            </motion.button>

            <AnimatePresence>
              {shortcutsOpen && (
                <motion.div
                  variants={dropdownVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="absolute right-0 top-12 w-96 rounded-2xl glass-modal p-4 z-50 space-y-4 origin-top-right"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
                      {t.header.shortcutsTitle}
                    </span>
                    <button
                      onClick={() => setShortcutsOpen(false)}
                      className="text-zinc-400 hover:text-white transition"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    {[
                      ['Ctrl + K', t.shortcuts.searchProject],
                      ['N', t.shortcuts.newNote],
                      ['F', t.shortcuts.localFiles],
                      ['?', t.shortcuts.openMenu],
                      ['Esc', t.shortcuts.closePanels],
                    ].map(([key, desc]) => (
                      <div key={key} className="flex items-center justify-between gap-2">
                        <span className="text-zinc-400 truncate">{desc}</span>
                        <kbd className="px-1.5 py-0.5 font-mono text-[10px] rounded cima-kbd shrink-0">
                          {key}
                        </kbd>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-white/[0.08] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
                        {t.header.conventionalCommits}
                      </span>
                      <span className="text-[10px] text-zinc-500">{t.header.clickToCopyPrefix}</span>
                    </div>

                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {CONVENTIONAL_COMMITS.map((c) => (
                        <motion.button
                          key={c.type}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => copyCommitPrefix(c.type)}
                          className="w-full text-left px-2.5 py-2 rounded-xl glass-inset glass-inset-interactive flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <code className="text-[11px] font-mono font-semibold cima-accent-text">
                                {c.type}
                              </code>
                              <span className="text-[11px] text-zinc-300">
                                {t.commitsGuide[c.type]}
                              </span>
                            </div>
                            <p className="text-[10px] font-mono text-zinc-500 truncate mt-0.5">
                              {c.example}
                            </p>
                          </div>
                          {copiedCommit === c.type ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                          )}
                        </motion.button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Botón de Configuración */}
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              setSettingsOpen(true);
              setShortcutsOpen(false);
            }}
            title={t.header.settingsTooltip}
            className={`p-2 rounded-full transition ${
              settingsOpen
                ? 'cima-active-pill text-white'
                : 'glass-pill text-zinc-300 hover:text-white'
            }`}
          >
            <Settings className="w-4 h-4" />
          </motion.button>
        </div>
      </header>

      {/* Layout principal */}
      <div className="flex-1 flex overflow-hidden relative z-10">
        {/* Sidebar flotante de Proyectos */}
        <aside className="w-64 m-3 mr-0 rounded-2xl glass-shell flex flex-col shrink-0 p-3 gap-2.5">
          <div className="px-2 pt-1 pb-0.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              {t.sidebar.projects}
            </span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full cima-accent-badge">
              {sidebarProjects.length}
            </span>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ProjectStatus)}
            className="w-full px-2.5 py-1.5 rounded-xl glass-input text-xs outline-none"
          >
            <option value="all">{t.sidebar.allStatuses}</option>
            <option value="production">{t.status.production}</option>
            <option value="testing">{t.status.testing}</option>
            <option value="maintenance">{t.status.maintenance}</option>
            <option value="finished">{t.status.finished}</option>
            <option value="cancelled">{t.status.cancelled}</option>
          </select>

          <motion.div
            variants={staggerContainer(0.03)}
            initial="initial"
            animate="animate"
            className="flex-1 overflow-y-auto space-y-1.5 pr-1"
          >
            {sidebarProjects.map((p) => {
              const styleMeta = STATUS_STYLE[p.status];
              const active = selected?.id === p.id;
              return (
                <motion.button
                  key={p.id}
                  variants={staggerItem}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  transition={SPRING_TACTILE}
                  onClick={() => handleSelectProject(p.id)}
                  className={`relative w-full text-left px-3 py-2.5 rounded-xl transition flex items-center justify-between border ${
                    active
                      ? 'border-transparent'
                      : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.06] hover:border-white/15'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="activeProjectPill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-xl cima-active-pill"
                    />
                  )}
                  <div className="min-w-0 relative z-10">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${styleMeta.dot}`} />
                      <span
                        className={`text-sm font-medium truncate ${
                          p.status === 'cancelled'
                            ? 'line-through text-zinc-500'
                            : active
                              ? 'text-white'
                              : 'text-zinc-200'
                        }`}
                      >
                        {p.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1 pl-4">
                      <span className="text-[11px] font-mono cima-accent-text opacity-85">{p.version}</span>
                      <span className="text-[11px] text-zinc-600">•</span>
                      <span className="text-[11px] text-zinc-400 truncate">{statusLabel(p.status)}</span>
                    </div>
                  </div>
                  {(p.pending_notes ?? 0) > 0 && (
                    <span className="relative z-10 text-[11px] font-mono px-2 py-0.5 rounded-full cima-accent-badge shrink-0">
                      {p.pending_notes}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </motion.div>
        </aside>

        {/* Área derecha: Proyecto seleccionado o Dashboard de inicio */}
        <main className="flex-1 overflow-y-auto p-5">
          <AnimatePresence mode="wait">
            {selected ? (
              <motion.div
                key={`project-${selected.id}`}
                variants={viewVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="grid grid-cols-12 gap-5 items-start max-w-[1600px] mx-auto"
              >
                {/* Columna central: Header + Notas/Archivos/Notebook */}
                <div className="col-span-12 lg:col-span-7 xl:col-span-7 space-y-5 min-w-0">
                  <div className="p-5 rounded-3xl glass-card space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        {isEditingProject ? (
                          <form onSubmit={handleSaveProjectEdit} className="space-y-2 pr-2">
                            <input
                              autoFocus
                              required
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-full px-3 py-1.5 rounded-xl glass-input text-sm font-semibold"
                            />
                            <textarea
                              value={editDesc}
                              onChange={(e) => setEditDesc(e.target.value)}
                              rows={2}
                              placeholder={t.project.descPlaceholder}
                              className="w-full px-3 py-1.5 rounded-xl glass-input text-xs resize-none"
                            />
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] text-zinc-400">{t.project.deadlineLabel}</span>
                              <input
                                type="date"
                                value={editDeadline}
                                onChange={(e) => setEditDeadline(e.target.value)}
                                className="px-2.5 py-1 rounded-lg glass-input text-xs font-mono text-zinc-200"
                              />
                              {editDeadline && (
                                <button
                                  type="button"
                                  onClick={() => setEditDeadline('')}
                                  className="text-[11px] text-zinc-500 hover:text-zinc-200"
                                >
                                  {t.project.remove}
                                </button>
                              )}
                              <span className="text-[11px] text-zinc-400 ml-2">{t.project.aiAgentLabel}</span>
                              <select
                                value={editAiAgent}
                                onChange={(e) => setEditAiAgent(e.target.value)}
                                className="px-2.5 py-1 rounded-lg glass-input text-xs text-zinc-200 outline-none"
                              >
                                <option value="">{t.project.aiAgentDefaultOption}</option>
                                {AI_AGENT_PRESETS.map((agent) => (
                                  <option key={agent.id} value={agent.id}>
                                    {agent.label}
                                  </option>
                                ))}
                                <option value="custom">
                                  {settings.customAiAgentName?.trim() || t.project.aiAgentCustomOption}
                                </option>
                              </select>
                            </div>
                            <div className="flex items-center gap-2">
                              <motion.button
                                whileTap={{ scale: 0.97 }}
                                type="submit"
                                className="px-3 py-1 rounded-lg cima-btn-primary text-xs font-medium"
                              >
                                {t.project.save}
                              </motion.button>
                              <button
                                type="button"
                                onClick={() => setIsEditingProject(false)}
                                className="px-3 py-1 rounded-lg text-xs text-zinc-400 hover:text-white"
                              >
                                {t.project.cancel}
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <h1 className="text-xl font-semibold tracking-tight text-white">
                                {selected.name}
                              </h1>
                              <span className="text-xs font-mono px-2.5 py-0.5 rounded-full cima-accent-badge">
                                {selected.version}
                              </span>
                              {selected.deadline && (
                                <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-200 border border-amber-400/30 flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  {selected.deadline}
                                </span>
                              )}
                              <button
                                onClick={startEditProject}
                                title={t.project.editTooltip}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="text-xs text-zinc-300 mt-1.5">
                              {selected.description || t.project.noDescription}
                            </p>
                            <div className="flex items-center gap-2 flex-wrap mt-3">
                              {selected.local_path && (
                                <>
                                  <motion.button
                                    whileTap={{ scale: 0.97 }}
                                    onClick={() => api.openProjectLocal(selected.id, 'ide')}
                                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl glass-pill text-[11px] text-zinc-200 hover:text-white"
                                  >
                                    <Terminal className="w-3 h-3 cima-accent-icon" />
                                    {`${t.dashboard.openInIde} ${getIdeDisplayName(settings.ideCommand)}`}
                                  </motion.button>
                                  <motion.button
                                    whileTap={{ scale: 0.97 }}
                                    onClick={() => api.openProjectLocal(selected.id, 'folder')}
                                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl glass-pill text-[11px] text-zinc-300 hover:text-white"
                                  >
                                    <FolderOpen className="w-3 h-3 text-zinc-400" />
                                    {t.project.folder}
                                  </motion.button>
                                </>
                              )}
                              {(() => {
                                const effectiveAgent = resolveEffectiveAiAgent(
                                  selected.ai_agent,
                                  settings,
                                  t.settings.customAgentFallback
                                );
                                const useNotebookShortcut =
                                  effectiveAgent.id === 'gemini' &&
                                  Boolean(selected.gemini_notebook_url?.trim());
                                const targetUrl = useNotebookShortcut
                                  ? selected.gemini_notebook_url!.trim()
                                  : effectiveAgent.url;
                                return (
                                  <motion.button
                                    type="button"
                                    whileTap={{ scale: 0.97 }}
                                    onClick={() =>
                                      window.open(targetUrl, '_blank', 'noopener,noreferrer')
                                    }
                                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl glass-pill text-[11px] text-zinc-200 hover:text-white"
                                  >
                                    <Sparkles className="w-3 h-3 cima-accent-icon" />
                                    {useNotebookShortcut
                                      ? t.project.openNotebook
                                      : `${t.dashboard.openInIde} ${effectiveAgent.name}`}
                                  </motion.button>
                                );
                              })()}
                            </div>
                          </>
                        )}
                      </div>

                      <select
                        value={selected.status}
                        onChange={(e) => handleStatusChange(e.target.value as ProjectStatus)}
                        className={`text-xs font-medium px-3 py-1.5 rounded-full border outline-none cursor-pointer shrink-0 backdrop-blur-md ${
                          STATUS_STYLE[selected.status].badge
                        }`}
                      >
                        <option value="testing">{t.status.testing}</option>
                        <option value="production">{t.status.production}</option>
                        <option value="maintenance">{t.status.maintenance}</option>
                        <option value="finished">{t.status.finished}</option>
                        <option value="cancelled">{t.status.cancelled}</option>
                      </select>
                    </div>

                    {/* Pestañas + Botón Documentar Update */}
                    <div className="flex items-center justify-between gap-2 flex-wrap pt-3 border-t border-white/[0.08]">
                      <div className="flex items-center gap-1.5 flex-wrap p-1 rounded-full glass-inset">
                        {projectTabs.map((tabItem) => {
                          const Icon = tabItem.icon;
                          const isActive = activeTab === tabItem.id;
                          return (
                            <button
                              key={tabItem.id}
                              onClick={() => setActiveTab(tabItem.id)}
                              className={`relative px-3 py-1.5 rounded-full text-xs font-medium transition ${
                                isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              {isActive && (
                                <motion.span
                                  layoutId="activeProjectTab"
                                  transition={SPRING_SNAPPY}
                                  className="absolute inset-0 rounded-full cima-active-pill"
                                />
                              )}
                              <span className="relative z-10 flex items-center gap-1.5">
                                <Icon className="w-3.5 h-3.5 cima-accent-icon" />
                                {tabItem.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        transition={SPRING_TACTILE}
                        onClick={openReleaseModal}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition border ${
                          undocumentedDoneNotes.length > 0
                            ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200 hover:bg-emerald-500/30 shadow-[0_0_16px_rgba(16,185,129,0.22)]'
                            : 'glass-pill text-zinc-300 hover:text-white'
                        }`}
                      >
                        <Rocket className="w-3.5 h-3.5" />
                        {t.project.documentUpdate}
                        {undocumentedDoneNotes.length > 0 && (
                          <span className="px-1.5 py-0.2 rounded-full bg-emerald-400/25 text-emerald-100 font-mono text-[10px]">
                            {undocumentedDoneNotes.length}
                          </span>
                        )}
                      </motion.button>
                    </div>
                  </div>

                  {/* Contenido central */}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeTab}
                      variants={viewVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                    >
                      {activeTab === 'local' ? (
                        <FileExplorer
                          project={selected}
                          mode="local"
                          onUpdated={() => loadProjects(selected.id)}
                        />
                      ) : activeTab === 'github' ? (
                        <FileExplorer
                          project={selected}
                          mode="github"
                          onUpdated={() => loadProjects(selected.id)}
                        />
                      ) : activeTab === 'notebook' ? (
                        <NotebookPanel
                          project={selected}
                          onUpdated={() => loadProjects(selected.id)}
                        />
                      ) : (
                        <div className="p-5 rounded-3xl glass-card space-y-4">
                          <div className="flex items-center justify-between">
                            <h2 className="text-sm font-semibold text-zinc-200">
                              {t.project.notesAndTodos}
                            </h2>
                            <span className="text-[11px] text-zinc-400">
                              {t.project.press}{' '}
                              <kbd className="px-1.5 py-0.5 rounded cima-kbd font-mono">
                                N
                              </kbd>{' '}
                              {t.project.toWrite}
                            </span>
                          </div>

                          <form onSubmit={handleAddNote} className="flex flex-wrap gap-2">
                            <select
                              value={noteType}
                              onChange={(e) => setNoteType(e.target.value as NoteType)}
                              className="px-3 py-2 rounded-xl glass-input text-xs"
                            >
                              <option value="improvement">{t.noteType.improvement}</option>
                              <option value="bug">{t.noteType.bug}</option>
                              <option value="update">{t.noteType.update}</option>
                              <option value="general">{t.noteType.general}</option>
                            </select>
                            <input
                              ref={noteInputRef}
                              value={noteText}
                              onChange={(e) => setNoteText(e.target.value)}
                              placeholder={t.project.addNotePlaceholder}
                              className="flex-1 min-w-[180px] px-3.5 py-2 rounded-xl glass-input text-sm"
                            />
                            <input
                              type="date"
                              value={noteDeadline}
                              onChange={(e) => setNoteDeadline(e.target.value)}
                              title={t.dashboard.deadlineOptionalTitle}
                              className="px-2.5 py-2 rounded-xl glass-input text-xs font-mono text-zinc-300"
                            />
                            <motion.button
                              whileTap={{ scale: 0.97 }}
                              transition={SPRING_TACTILE}
                              type="submit"
                              className="px-4 py-2 rounded-xl cima-btn-primary text-xs font-medium"
                            >
                              {t.project.save}
                            </motion.button>
                          </form>

                          <motion.div
                            key={`notes-list-${selected.id}`}
                            variants={staggerContainer(0.03)}
                            initial="initial"
                            animate="animate"
                            className="space-y-2"
                          >
                            {selected.notes?.length ? (
                              selected.notes.map((n) => (
                                <motion.div
                                  key={n.id}
                                  variants={staggerItem}
                                  whileHover={{ y: -2 }}
                                  transition={SPRING_TACTILE}
                                  className="group flex items-center justify-between gap-3 px-4 py-3 rounded-2xl glass-inset glass-inset-interactive"
                                >
                                  <button
                                    onClick={() => handleToggleNote(n.id, n.is_done)}
                                    className="flex items-center gap-3 text-left flex-1 min-w-0"
                                  >
                                    {n.is_done ? (
                                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                                    ) : (
                                      <Circle className="w-4 h-4 text-zinc-500 group-hover:text-zinc-200 transition shrink-0" />
                                    )}
                                    <span
                                      className={`text-sm truncate ${
                                        n.is_done ? 'line-through text-zinc-500' : 'text-zinc-100'
                                      }`}
                                    >
                                      {n.content}
                                    </span>
                                  </button>

                                  <div className="flex items-center gap-2 shrink-0">
                                    {n.deadline && (
                                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/25 flex items-center gap-1">
                                        <Calendar className="w-2.5 h-2.5" />
                                        {n.deadline}
                                      </span>
                                    )}
                                    {n.is_done === 1 && !n.release_id && (
                                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                                        {t.project.undocumented}
                                      </span>
                                    )}
                                    <span
                                      className={`text-[10px] font-medium px-2.5 py-0.5 rounded-full border ${
                                        NOTE_TYPE_COLOR[n.type]
                                      }`}
                                    >
                                      {noteTypeLabel(n.type)}
                                    </span>
                                    <button
                                      onClick={() => handleDeleteNote(n.id)}
                                      className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-red-400 transition"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </motion.div>
                              ))
                            ) : (
                              <p className="text-xs text-zinc-500 py-6 text-center border border-dashed border-white/10 rounded-2xl">
                                {t.project.noNotes}
                              </p>
                            )}
                          </motion.div>
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Columna derecha permanente: Grafo + Historial */}
                <div className="col-span-12 lg:col-span-5 xl:col-span-5 flex flex-col gap-5 min-w-0">
                  <FileGraph project={selected} />
                  <ProjectHistory project={selected} refreshKey={historyRefreshKey} />
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="dashboard"
                variants={viewVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="h-full"
              >
                <DashboardHome
                  projects={projects}
                  logoUrl={logoUrl}
                  settings={settings}
                  onUpdateWidgets={async (nextWidgets: DashboardWidgetItem[]) => {
                    onSettingsChange({ ...settings, dashboardWidgets: nextWidgets });
                    const res = await api
                      .updateSettings({ dashboardWidgets: nextWidgets })
                      .catch(() => null);
                    if (res?.settings) {
                      onSettingsChange(res.settings);
                    }
                  }}
                  onSelectProject={handleSelectProject}
                  onProjectUpdated={() => loadProjects()}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Modal Documentar Update */}
      <AnimatePresence>
        {releaseOpen && selected && (
          <motion.div
            variants={modalBackdropVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={() => setReleaseOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-4"
          >
            <motion.form
              variants={modalPanelVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              onSubmit={handleDocumentRelease}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl glass-modal p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Rocket className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-sm font-semibold text-white">
                    {t.releaseModal.title} — {selected.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setReleaseOpen(false)}
                  className="text-zinc-400 hover:text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">
                    {t.releaseModal.current}{' '}
                    <code className="font-mono cima-accent-text">{selected.version}</code>
                  </span>
                  <div className="flex gap-1.5">
                    {(['patch', 'minor', 'major'] as const).map((part) => (
                      <motion.button
                        key={part}
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() => setRelVersion(bumpVersion(selected.version, part))}
                        className="px-2 py-0.5 rounded-md glass-pill text-[10px] font-mono text-zinc-200 hover:text-white"
                      >
                        +{part}
                      </motion.button>
                    ))}
                  </div>
                </div>
                <input
                  required
                  value={relVersion}
                  onChange={(e) => setRelVersion(e.target.value)}
                  placeholder={t.releaseModal.newVersionPlaceholder}
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-sm font-mono"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    ref={relTitleInputRef}
                    value={relTitle}
                    onChange={(e) => setRelTitle(e.target.value)}
                    placeholder={t.releaseModal.titlePlaceholder}
                    className="flex-1 min-w-0 px-3.5 py-2 rounded-xl glass-input text-xs"
                  />
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setCheatSheetOpen((v) => !v)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-medium shrink-0 transition ${
                      cheatSheetOpen
                        ? 'cima-active-pill text-white'
                        : 'glass-pill cima-accent-text hover:text-white'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 cima-accent-icon" />
                    {t.releaseModal.cheatSheetButton}
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        cheatSheetOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </motion.button>
                </div>

                <AnimatePresence initial={false}>
                  {cheatSheetOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="p-3 rounded-2xl glass-inset space-y-2.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="text-[11px] text-zinc-300">
                            <span className="text-zinc-400 mr-1.5">
                              {t.releaseModal.cheatSheetFormatLabel}
                            </span>
                            <code className="font-mono cima-accent-text">
                              {t.releaseModal.cheatSheetFormatCode}
                            </code>
                          </div>
                          <span className="text-[10px] text-zinc-500">
                            {t.releaseModal.cheatSheetHint}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                          {CONVENTIONAL_COMMITS.map((c) => (
                            <motion.button
                              key={c.type}
                              type="button"
                              whileTap={{ scale: 0.97 }}
                              onClick={() => applyCommitTypePrefix(c.type)}
                              className="text-left px-2.5 py-1.5 rounded-xl glass-pill hover:border-white/20 transition space-y-0.5"
                            >
                              <div className="flex items-center gap-1.5">
                                <code className="text-[11px] font-mono font-semibold cima-accent-text">
                                  {c.type}:
                                </code>
                                <span className="text-[11px] text-zinc-200 truncate">
                                  {t.commitsGuide[c.type]}
                                </span>
                              </div>
                              <p className="text-[10px] font-mono text-zinc-500 truncate">
                                {c.example}
                              </p>
                            </motion.button>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <textarea
                value={relSummary}
                onChange={(e) => setRelSummary(e.target.value)}
                placeholder={t.releaseModal.summaryPlaceholder}
                rows={2}
                className="w-full px-3.5 py-2 rounded-xl glass-input text-xs resize-none"
              />

              <div className="p-3 rounded-xl glass-inset space-y-1.5 max-h-36 overflow-y-auto">
                <p className="text-[11px] font-medium text-zinc-400">
                  {t.releaseModal.completedNotesIncluded} ({undocumentedDoneNotes.length}):
                </p>
                {undocumentedDoneNotes.length ? (
                  undocumentedDoneNotes.map((n) => (
                    <p key={n.id} className="text-xs text-zinc-200 flex items-center gap-1.5">
                      <span className="text-emerald-400">✓</span>
                      <span className="truncate">{n.content}</span>
                    </p>
                  ))
                ) : (
                  <p className="text-[11px] text-zinc-500">
                    {t.releaseModal.noDoneNotes}
                  </p>
                )}
              </div>

              {gitStatus?.isRepo ? (
                <div className="p-3 rounded-xl glass-inset space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 text-zinc-200 font-medium">
                      <GitCommitHorizontal className="w-3.5 h-3.5 cima-accent-icon" />
                      {t.releaseModal.gitLocal} ({gitStatus.branch})
                    </span>
                    <span className="font-mono text-[10px] text-zinc-400">
                      {gitStatus.changedFiles}{' '}
                      {gitStatus.changedFiles === 1 ? t.releaseModal.change : t.releaseModal.changes}
                    </span>
                  </div>

                  {gitStatus.changedFiles > 0 ? (
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={doCommit}
                          onChange={(e) => setDoCommit(e.target.checked)}
                          className="accent-emerald-500 rounded"
                        />
                        {t.releaseModal.autoCommit} (
                        {relTitle.trim() || `chore(release): ${relVersion || 'update'}`})
                      </label>

                      {doCommit && gitStatus.hasRemote && (
                        <label className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer pl-5">
                          <input
                            type="checkbox"
                            checked={doPush}
                            onChange={(e) => setDoPush(e.target.checked)}
                            className="accent-emerald-500 rounded"
                          />
                          {t.releaseModal.pushRemote}
                        </label>
                      )}
                    </div>
                  ) : (
                    <p className="text-[11px] text-zinc-500">
                      {t.releaseModal.cleanTree}
                    </p>
                  )}
                </div>
              ) : selected.github_repo && !selected.local_path ? (
                <p className="text-[11px] text-zinc-500 px-1">
                  {t.releaseModal.remoteOnlyNotice}
                </p>
              ) : null}

              {releaseError && (
                <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2">
                  {releaseError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReleaseOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs text-zinc-400 hover:text-white transition"
                >
                  {t.releaseModal.cancel}
                </button>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="submit"
                  disabled={releaseLoading}
                  className="px-4 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-500 disabled:opacity-50 shadow-[0_0_16px_rgba(16,185,129,0.32)] transition"
                >
                  {releaseLoading
                    ? t.releaseModal.publishing
                    : doCommit
                      ? `${t.releaseModal.publishAndCommit} ${relVersion || ''}`
                      : `${t.releaseModal.publish} ${relVersion || 'Update'}`}
                </motion.button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Paleta de Comandos (Ctrl + K) */}
      <AnimatePresence>
        {cmdOpen && (
          <motion.div
            variants={modalBackdropVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={() => setCmdOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-start justify-center pt-24 z-50"
          >
            <motion.div
              variants={modalPanelVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-3xl glass-modal overflow-hidden"
            >
              <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-white/[0.08]">
                <Search className="w-4 h-4 cima-accent-icon" />
                <input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.cmdModal.placeholder}
                  className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-500"
                />
                <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded cima-kbd">
                  ESC
                </kbd>
              </div>
              <div className="p-2 max-h-72 overflow-y-auto space-y-1">
                {filteredProjects.map((p) => (
                  <motion.button
                    key={p.id}
                    whileHover={{ x: 2 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => handleSelectProject(p.id)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl hover:bg-white/[0.07] text-sm text-left transition"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`w-2 h-2 rounded-full ${STATUS_STYLE[p.status].dot}`} />
                      <span className="text-zinc-100">{p.name}</span>
                    </div>
                    <span className="text-xs font-mono cima-accent-text opacity-85">{p.version}</span>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Nuevo Proyecto */}
      <AnimatePresence>
        {newProjectOpen && (
          <motion.div
            variants={modalBackdropVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={() => setNewProjectOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-4"
          >
            <motion.form
              variants={modalPanelVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              onSubmit={handleCreateProject}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl glass-modal p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">{t.newProjectModal.title}</h3>
                <button
                  type="button"
                  onClick={() => setNewProjectOpen(false)}
                  className="text-zinc-400 hover:text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3">
                <input
                  autoFocus
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={t.newProjectModal.namePlaceholder}
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-sm"
                />
                <input
                  value={newVersion}
                  onChange={(e) => setNewVersion(e.target.value)}
                  placeholder={t.newProjectModal.versionPlaceholder}
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-sm font-mono"
                />
                <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl glass-input">
                  <span className="text-xs text-zinc-400">{t.newProjectModal.deadlineOptional}</span>
                  <input
                    type="date"
                    value={newDeadline}
                    onChange={(e) => setNewDeadline(e.target.value)}
                    className="bg-transparent text-xs font-mono text-zinc-200 outline-none"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl glass-input">
                  <span className="text-xs text-zinc-400">{t.newProjectModal.aiAgentLabel}</span>
                  <select
                    value={newAiAgent}
                    onChange={(e) => setNewAiAgent(e.target.value)}
                    className="bg-transparent text-xs text-zinc-200 outline-none"
                  >
                    <option value="">{t.project.aiAgentDefaultOption}</option>
                    {AI_AGENT_PRESETS.map((agent) => (
                      <option key={agent.id} value={agent.id}>
                        {agent.label}
                      </option>
                    ))}
                    <option value="custom">
                      {settings.customAiAgentName?.trim() || t.project.aiAgentCustomOption}
                    </option>
                  </select>
                </div>
                <textarea
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder={t.newProjectModal.descPlaceholder}
                  rows={3}
                  className="w-full px-3.5 py-2 rounded-xl glass-input text-sm resize-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewProjectOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs text-zinc-400 hover:text-white transition"
                >
                  {t.newProjectModal.cancel}
                </button>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="submit"
                  className="px-4 py-1.5 rounded-xl cima-btn-primary text-xs font-medium"
                >
                  {t.newProjectModal.createButton}
                </motion.button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal de Configuración Persistente */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        hasCustomIcon={hasCustomIcon}
        logoUrl={logoUrl}
        onSettingsChange={onSettingsChange}
        onReset={onResetSettings}
      />
    </div>
  );
}

export default function App() {
  const [settings, setSettings] = useState<CimaSettings>(DEFAULT_SETTINGS);
  const [hasCustomIcon, setHasCustomIcon] = useState(false);
  const [iconVersion, setIconVersion] = useState(0);

  useEffect(() => {
    applySettingsToDom(DEFAULT_SETTINGS);
    api
      .getSettings()
      .then((res) => {
        if (!res?.settings) return;
        setSettings(res.settings);
        setHasCustomIcon(Boolean(res.hasCustomIcon));
        setIconVersion(res.iconVersion || Date.now());
        applySettingsToDom(res.settings);
        const iconUrl = res.hasCustomIcon ? getCustomIconUrl(res.iconVersion || Date.now()) : '/logo.jpg';
        updateFavicon(iconUrl);
        if (res.hasCustomIcon && res.winIconPath && window.cimaElectron?.setWindowIcon) {
          window.cimaElectron.setWindowIcon(res.winIconPath).catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  const handleSettingsChange = (
    next: CimaSettings,
    meta?: { hasCustomIcon?: boolean; iconVersion?: number; winIconPath?: string }
  ) => {
    setSettings(next);
    applySettingsToDom(next);
    if (meta?.hasCustomIcon !== undefined) {
      setHasCustomIcon(meta.hasCustomIcon);
    }
    if (meta?.iconVersion !== undefined) {
      setIconVersion(meta.iconVersion);
    }
    const effectiveHasIcon = meta?.hasCustomIcon !== undefined ? meta.hasCustomIcon : hasCustomIcon;
    const effectiveVer = meta?.iconVersion !== undefined ? meta.iconVersion : iconVersion;
    updateFavicon(effectiveHasIcon ? getCustomIconUrl(effectiveVer) : '/logo.jpg');
  };

  const handleResetSettings = async () => {
    const res = await api.resetSettings();
    setSettings(res.settings);
    setHasCustomIcon(false);
    setIconVersion(res.iconVersion || Date.now());
    applySettingsToDom(res.settings);
    updateFavicon('/logo.jpg');
    if (window.cimaElectron?.setWindowIcon) {
      await window.cimaElectron.setWindowIcon('');
    }
  };

  const logoUrl = hasCustomIcon ? getCustomIconUrl(iconVersion) : '/logo.jpg';

  return (
    <I18nProvider language={settings.language}>
      <AppContent
        settings={settings}
        hasCustomIcon={hasCustomIcon}
        logoUrl={logoUrl}
        onSettingsChange={handleSettingsChange}
        onResetSettings={handleResetSettings}
      />
    </I18nProvider>
  );
}
