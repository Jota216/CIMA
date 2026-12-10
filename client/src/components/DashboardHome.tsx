import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    AlertTriangle,
    ArrowUpRight,
    Calendar as CalendarIcon,
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    Circle,
    Clock,
    ExternalLink,
    FolderGit2,
    FolderKanban,
    GitBranch,
    GripVertical,
    HardDrive,
    Pencil,
    Plus,
    Rocket,
    RotateCcw,
    SlidersHorizontal,
    Terminal,
    Trash2,
    X,
} from 'lucide-react';
import {
    api,
    type CalendarEvent,
    type CimaSettings,
    type DashboardData,
    type DashboardWidgetId,
    type DashboardWidgetItem,
    type NoteType,
    type Project,
    type ProjectStatus,
} from '../lib/api';
import { useI18n } from '../lib/i18n';
import { SPRING_TACTILE, staggerContainer, staggerItem } from '../lib/motion';
import { DEFAULT_DASHBOARD_WIDGETS, getIdeDisplayName } from '../lib/settings';
import AnimatedNumber from './AnimatedNumber';
import CalendarEventModal, { CALENDAR_CATEGORY_META } from './CalendarEventModal';

interface Props {
    projects: Project[];
    logoUrl: string;
    settings: CimaSettings;
    onUpdateWidgets: (widgets: DashboardWidgetItem[]) => Promise<void> | void;
    onSelectProject: (id: number) => void;
    onProjectUpdated: () => void;
}

const STATUS_DOT: Record<ProjectStatus, string> = {
    production: 'bg-emerald-400',
    testing: 'bg-amber-400',
    maintenance: 'bg-sky-400',
    finished: 'bg-zinc-200',
    cancelled: 'bg-red-500',
};

function toLocalIsoDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function getDaysDiff(dateStr: string): number {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [y, m, d] = dateStr.split('-').map(Number);
    const target = new Date(y, m - 1, d);
    return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export default function DashboardHome({
    projects,
    logoUrl,
    settings,
    onUpdateWidgets,
    onSelectProject,
    onProjectUpdated,
}: Props) {
    const { language, t, statusLabel, widgetLabel, calendarCategoryLabel } = useI18n();
    const [data, setData] = useState<DashboardData | null>(null);
    const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
    const [now, setNow] = useState(() => new Date());
    const [calMonth, setCalMonth] = useState(() => {
        const d = new Date();
        return new Date(d.getFullYear(), d.getMonth(), 1);
    });
    const [selectedDay, setSelectedDay] = useState<string | null>(null);

    // Modal de fecha personalizada
    const [eventModalOpen, setEventModalOpen] = useState(false);
    const [eventModalDate, setEventModalDate] = useState(() => toLocalIsoDate(new Date()));
    const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

    // Edición de widgets
    const [editMode, setEditMode] = useState(false);
    const [draggingId, setDraggingId] = useState<DashboardWidgetId | null>(null);
    const [dragOverId, setDragOverId] = useState<DashboardWidgetId | null>(null);
    const [colCount, setColCount] = useState(() => {
        if (typeof window === 'undefined') return 3;
        return window.innerWidth >= 1150 ? 3 : window.innerWidth >= 768 ? 2 : 1;
    });

    useEffect(() => {
        const updateCols = () => {
            setColCount(window.innerWidth >= 1150 ? 3 : window.innerWidth >= 768 ? 2 : 1);
        };
        window.addEventListener('resize', updateCols);
        return () => window.removeEventListener('resize', updateCols);
    }, []);

    // Captura rápida
    const activeProjects = useMemo(
        () => projects.filter((p) => p.status !== 'cancelled'),
        [projects]
    );
    const [quickProjectId, setQuickProjectId] = useState<number>(activeProjects[0]?.id ?? 0);
    const [quickContent, setQuickContent] = useState('');
    const [quickType, setQuickType] = useState<NoteType>('improvement');
    const [quickDeadline, setQuickDeadline] = useState('');
    const [quickSaving, setQuickSaving] = useState(false);

    const loadDashboard = async () => {
        const [dash, events] = await Promise.all([
            api.getDashboard(),
            api.getCalendarEvents().catch(() => [] as CalendarEvent[]),
        ]);
        setData(dash);
        setCalendarEvents(Array.isArray(events) ? events : []);
    };

    useEffect(() => {
        loadDashboard();
    }, [projects]);

    useEffect(() => {
        if (!quickProjectId && activeProjects.length > 0) {
            setQuickProjectId(activeProjects[0].id);
        }
    }, [activeProjects, quickProjectId]);

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 1000 * 30);
        return () => clearInterval(timer);
    }, []);

    const handleQuickNote = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!quickProjectId || !quickContent.trim()) return;
        setQuickSaving(true);
        try {
            await api.createNote(quickProjectId, quickContent.trim(), quickType, quickDeadline || null);
            setQuickContent('');
            setQuickDeadline('');
            await loadDashboard();
            onProjectUpdated();
        } finally {
            setQuickSaving(false);
        }
    };

    const handleToggleEventCompleted = async (ev: CalendarEvent) => {
        const nextVal = ev.completed ? 0 : 1;
        setCalendarEvents((prev) =>
            prev.map((item) => (item.id === ev.id ? { ...item, completed: nextVal } : item))
        );
        await api.updateCalendarEvent(ev.id, { completed: nextVal }).catch(() => {});
        await loadDashboard();
    };

    const handleDeleteCalendarEvent = async (id: number) => {
        setCalendarEvents((prev) => prev.filter((item) => item.id !== id));
        await api.deleteCalendarEvent(id).catch(() => {});
        await loadDashboard();
    };

    const openCreateEventModal = (dateIso?: string) => {
        setEditingEvent(null);
        setEventModalDate(dateIso || selectedDay || toLocalIsoDate(now));
        setEventModalOpen(true);
    };

    const openEditEventModal = (ev: CalendarEvent) => {
        setEditingEvent(ev);
        setEventModalDate(ev.event_date);
        setEventModalOpen(true);
    };

    // Calendario mensual
    const todayIso = toLocalIsoDate(now);
    const deadlineDates = useMemo(() => {
        const set = new Set<string>();
        data?.deadlines.forEach((d) => set.add(d.deadline));
        return set;
    }, [data]);

    const eventsByDate = useMemo(() => {
        const map = new Map<string, CalendarEvent[]>();
        for (const ev of calendarEvents) {
            const list = map.get(ev.event_date) || [];
            list.push(ev);
            map.set(ev.event_date, list);
        }
        return map;
    }, [calendarEvents]);

    const calendarCells = useMemo(() => {
        const year = calMonth.getFullYear();
        const month = calMonth.getMonth();
        const firstDay = new Date(year, month, 1);
        const startOffset = (firstDay.getDay() + 6) % 7; // Lunes = 0
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        const cells: { iso: string; day: number }[] = [];
        for (let i = 0; i < startOffset; i++) cells.push({ iso: '', day: 0 });
        for (let d = 1; d <= daysInMonth; d++) {
            const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            cells.push({ iso, day: d });
        }
        return cells;
    }, [calMonth]);

    type MergedScheduleItem =
        | { entryType: 'deadline'; date: string; item: NonNullable<DashboardData['deadlines']>[number] }
        | { entryType: 'event'; date: string; event: CalendarEvent };

    const visibleScheduleItems = useMemo<MergedScheduleItem[]>(() => {
        const deadlines = (data?.deadlines ?? [])
            .filter((d) => !selectedDay || d.deadline === selectedDay)
            .map((item) => ({
                entryType: 'deadline' as const,
                date: item.deadline,
                item,
            }));

        const events = calendarEvents
            .filter((ev) => (selectedDay ? ev.event_date === selectedDay : !ev.completed))
            .map((event) => ({
                entryType: 'event' as const,
                date: event.event_date,
                event,
            }));

        const merged = [...events, ...deadlines].sort((a, b) => {
            if (a.entryType === 'event' && b.entryType === 'event') {
                if (a.event.completed !== b.event.completed) {
                    return a.event.completed - b.event.completed;
                }
            }
            return a.date.localeCompare(b.date);
        });

        return selectedDay ? merged : merged.slice(0, 8);
    }, [data, calendarEvents, selectedDay]);

    const handleDayCellClick = (iso: string) => {
        const hasDeadline = deadlineDates.has(iso);
        const hasEvents = (eventsByDate.get(iso)?.length ?? 0) > 0;

        if (!hasDeadline && !hasEvents) {
            setSelectedDay(iso);
            openCreateEventModal(iso);
            return;
        }

        if (selectedDay === iso) {
            openCreateEventModal(iso);
            return;
        }
        setSelectedDay(iso);
    };

    const timeStr = now.toLocaleTimeString(t.dashboard.locale, {
        hour: '2-digit',
        minute: '2-digit',
    });
    const dateLabel = now.toLocaleDateString(t.dashboard.locale, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    });
    const monthLabel = calMonth.toLocaleDateString(t.dashboard.locale, {
        month: 'long',
        year: 'numeric',
    });

    const rate = data?.stats.completionRate ?? 0;
    const ringRadius = 26;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const ringOffset = ringCircumference - (rate / 100) * ringCircumference;
    const ideDisplayName = getIdeDisplayName(settings.ideCommand);

    // Gestión de widgets editables
    const widgetConfig = settings.dashboardWidgets?.length
        ? settings.dashboardWidgets
        : DEFAULT_DASHBOARD_WIDGETS;

    const visibleWidgets = widgetConfig.filter((w) => w.visible);
    const cardWidgets = visibleWidgets.filter((w) => w.id !== 'recent_projects');
    const recentProjectsWidget = visibleWidgets.find((w) => w.id === 'recent_projects') || null;
    const dockFirst = visibleWidgets[0]?.id === 'recent_projects';

    const toggleWidgetVisibility = (id: DashboardWidgetId) => {
        const next = widgetConfig.map((w) =>
            w.id === id ? { ...w, visible: !w.visible } : w
        );
        onUpdateWidgets(next);
    };

    const swapCardWidgetPositions = (sourceId: DashboardWidgetId, targetId: DashboardWidgetId) => {
        if (sourceId === targetId) return;
        const fromIdx = widgetConfig.findIndex((w) => w.id === sourceId);
        const toIdx = widgetConfig.findIndex((w) => w.id === targetId);
        if (fromIdx < 0 || toIdx < 0) return;
        const next = [...widgetConfig];
        const tmp = next[fromIdx];
        next[fromIdx] = next[toIdx];
        next[toIdx] = tmp;
        onUpdateWidgets(next);
    };

    const moveCardWidgetByOffset = (id: DashboardWidgetId, offset: number) => {
        const currentCardIdx = cardWidgets.findIndex((w) => w.id === id);
        const targetCardIdx = currentCardIdx + offset;
        if (currentCardIdx < 0 || targetCardIdx < 0 || targetCardIdx >= cardWidgets.length) {
            return;
        }
        swapCardWidgetPositions(id, cardWidgets[targetCardIdx].id);
    };

    const moveDockPosition = (placeTop: boolean) => {
        const next = widgetConfig.filter((w) => w.id !== 'recent_projects');
        const dockItem: DashboardWidgetItem = { id: 'recent_projects', visible: true };
        if (placeTop) {
            next.unshift(dockItem);
        } else {
            next.push(dockItem);
        }
        onUpdateWidgets(next);
    };

    const reorderWidgetByDrop = (sourceId: DashboardWidgetId, targetId: DashboardWidgetId) => {
        swapCardWidgetPositions(sourceId, targetId);
    };

    const resetWidgetLayout = () => {
        onUpdateWidgets(DEFAULT_DASHBOARD_WIDGETS.map((w) => ({ ...w })));
    };

    const formatRelativeBadge = (dateStr: string) => {
        const diff = getDaysDiff(dateStr);
        if (diff < 0) {
            return {
                text:
                    language === 'en'
                        ? `${Math.abs(diff)}d ago`
                        : `${t.dashboard.daysAgo} ${Math.abs(diff)}d`,
                cls: 'bg-red-500/20 text-red-300 border-red-500/35',
            };
        }
        if (diff === 0) {
            return {
                text: t.dashboard.today,
                cls: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
            };
        }
        return {
            text: `${t.dashboard.inDays} ${diff}d`,
            cls: 'bg-white/[0.06] text-zinc-300 border-white/10',
        };
    };

    const renderWidgetBody = (id: DashboardWidgetId) => {
        switch (id) {
            case 'metrics':
                return (
                    <div className="grid grid-cols-2 gap-3">
                        <motion.div
                            whileHover={editMode ? undefined : { y: -3 }}
                            transition={SPRING_TACTILE}
                            className="p-3.5 xl:p-4 rounded-3xl glass-card glass-card-interactive flex flex-col justify-between min-w-0"
                        >
                            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider cima-accent-text font-medium opacity-85">
                                <span className="truncate">{t.dashboard.localTime}</span>
                                <Clock className="w-3.5 h-3.5 cima-accent-icon shrink-0" />
                            </div>
                            <div className="my-1.5">
                                <p className="text-lg xl:text-xl 2xl:text-2xl font-mono font-bold tracking-tight text-white whitespace-nowrap leading-none">
                                    {timeStr}
                                </p>
                                <p className="text-[11px] text-zinc-400 capitalize mt-1.5 truncate">
                                    {dateLabel}
                                </p>
                            </div>
                        </motion.div>

                        <motion.div
                            whileHover={editMode ? undefined : { y: -3 }}
                            transition={SPRING_TACTILE}
                            className="p-3.5 xl:p-4 rounded-3xl glass-card glass-card-interactive flex items-center justify-between gap-2 min-w-0"
                        >
                            <div className="min-w-0">
                                <span className="text-[10px] uppercase tracking-wider cima-accent-text font-medium opacity-85 block truncate">
                                    {t.dashboard.progress}
                                </span>
                                <p className="text-xl xl:text-2xl font-mono font-bold text-white mt-0.5 leading-tight">
                                    <AnimatedNumber value={rate} suffix="%" />
                                </p>
                                <p className="text-[10px] text-zinc-400 mt-0.5 whitespace-nowrap">
                                    <AnimatedNumber value={data?.stats.doneNotes ?? 0} />/
                                    <AnimatedNumber value={data?.stats.totalNotes ?? 0} />{' '}
                                    {t.dashboard.notesUnit}
                                </p>
                            </div>

                            <svg className="w-12 h-12 xl:w-14 xl:h-14 -rotate-90 shrink-0" viewBox="0 0 64 64">
                                <circle
                                    cx="32"
                                    cy="32"
                                    r={ringRadius}
                                    fill="none"
                                    stroke="rgba(255,255,255,0.08)"
                                    strokeWidth="6"
                                />
                                <motion.circle
                                    cx="32"
                                    cy="32"
                                    r={ringRadius}
                                    fill="none"
                                    stroke="rgb(var(--cima-accent-rgb))"
                                    strokeWidth="6"
                                    strokeLinecap="round"
                                    strokeDasharray={ringCircumference}
                                    initial={{ strokeDashoffset: ringCircumference }}
                                    animate={{ strokeDashoffset: ringOffset }}
                                    transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                                    style={{
                                        filter: 'drop-shadow(0 0 6px rgba(var(--cima-accent-rgb), 0.55))',
                                    }}
                                />
                            </svg>
                        </motion.div>
                    </div>
                );

            case 'pulse':
                return (
                    <motion.div
                        whileHover={editMode ? undefined : { y: -3 }}
                        transition={SPRING_TACTILE}
                        className="relative p-6 rounded-3xl glass-card glass-card-interactive overflow-hidden flex flex-col items-center text-center gap-3"
                    >
                        <div
                            className="absolute -top-16 w-52 h-52 rounded-full blur-3xl pointer-events-none"
                            style={{ backgroundColor: 'rgba(var(--cima-accent-rgb), 0.18)' }}
                        />
                        <div
                            className="h-20 w-20 rounded-2xl overflow-hidden relative z-10"
                            style={{
                                border: '1px solid rgba(var(--cima-accent-rgb), 0.45)',
                                boxShadow: '0 0 28px rgba(var(--cima-accent-rgb), 0.35)',
                            }}
                        >
                            <img src={logoUrl} alt="CIMA" className="h-full w-full object-cover" />
                        </div>
                        <div className="relative z-10">
                            <h1 className="text-lg font-semibold tracking-tight text-white">
                                {t.dashboard.commandCenter}
                            </h1>
                            <p className="text-xs text-zinc-400 mt-0.5">
                                <AnimatedNumber value={data?.stats.totalProjects ?? projects.length} />{' '}
                                {t.dashboard.registeredProjects}
                            </p>
                        </div>

                        <div className="w-full grid grid-cols-2 gap-2 pt-2 relative z-10">
                            {(['production', 'testing', 'maintenance', 'finished'] as ProjectStatus[]).map(
                                (st) => (
                                    <div
                                        key={st}
                                        className="px-3 py-2 rounded-xl glass-inset flex items-center justify-between"
                                    >
                                        <span className="flex items-center gap-1.5 text-[11px] text-zinc-300">
                                            <span className={`w-2 h-2 rounded-full ${STATUS_DOT[st]}`} />
                                            {statusLabel(st)}
                                        </span>
                                        <span className="text-xs font-mono font-semibold text-white">
                                            <AnimatedNumber value={data?.stats.byStatus[st] ?? 0} />
                                        </span>
                                    </div>
                                )
                            )}
                        </div>
                    </motion.div>
                );

            case 'stale_notes':
                return (
                    <div className="p-4 rounded-3xl glass-card space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                                {t.dashboard.staleNotes}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-500">
                                <AnimatedNumber value={data?.staleNotes.length ?? 0} />
                            </span>
                        </div>

                        {data?.staleNotes.length ? (
                            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                                {data.staleNotes.map((n) => (
                                    <motion.button
                                        key={n.id}
                                        whileHover={{ y: -2 }}
                                        whileTap={{ scale: 0.98 }}
                                        transition={SPRING_TACTILE}
                                        onClick={() => onSelectProject(n.project_id)}
                                        className="w-full text-left px-3 py-2 rounded-xl glass-inset hover:border-amber-500/40 transition flex items-center justify-between gap-2"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-xs text-zinc-100 truncate">{n.content}</p>
                                            <p className="text-[10px] text-zinc-500 truncate">
                                                {n.project_name}
                                            </p>
                                        </div>
                                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/25 shrink-0">
                                            {n.days_old}d
                                        </span>
                                    </motion.button>
                                ))}
                            </div>
                        ) : (
                            <p className="text-[11px] text-zinc-500 py-4 text-center border border-dashed border-white/10 rounded-xl">
                                {t.dashboard.allCaughtUp}
                            </p>
                        )}
                    </div>
                );

            case 'calendar':
                return (
                    <div className="p-4 rounded-3xl glass-card space-y-4">
                        <div className="flex items-center justify-between gap-2 flex-wrap gap-y-1.5">
                            <div className="flex items-center gap-2 min-w-0">
                                <CalendarIcon className="w-4 h-4 cima-accent-icon shrink-0" />
                                <span className="text-xs font-semibold capitalize text-white truncate">
                                    {monthLabel}
                                </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                                <motion.button
                                    type="button"
                                    whileTap={{ scale: 0.95 }}
                                    onClick={() => openCreateEventModal(selectedDay || todayIso)}
                                    className="flex items-center gap-1 px-2 py-1 rounded-lg glass-pill text-[10px] font-medium cima-accent-text hover:text-white mr-1"
                                >
                                    <Plus className="w-3 h-3" />
                                    {t.calendar.addDate}
                                </motion.button>
                                {selectedDay && (
                                    <motion.button
                                        type="button"
                                        whileTap={{ scale: 0.96 }}
                                        onClick={() => setSelectedDay(null)}
                                        className="text-[10px] px-2 py-0.5 rounded-md cima-accent-badge mr-0.5 hover:brightness-110 transition"
                                    >
                                        {t.dashboard.viewAll}
                                    </motion.button>
                                )}
                                <button
                                    type="button"
                                    onClick={() =>
                                        setCalMonth(
                                            new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1)
                                        )
                                    }
                                    className="p-1 rounded-lg hover:bg-white/[0.07] text-zinc-400 hover:text-white transition"
                                >
                                    <ChevronLeft className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setCalMonth(
                                            new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1)
                                        )
                                    }
                                    className="p-1 rounded-lg hover:bg-white/[0.07] text-zinc-400 hover:text-white transition"
                                >
                                    <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center">
                            {t.dashboard.daysHeader.map((d, idx) => (
                                <span key={`${d}-${idx}`} className="text-[10px] font-mono text-zinc-500 pb-1">
                                    {d}
                                </span>
                            ))}
                            {calendarCells.map((cell, idx) => {
                                if (!cell.iso) return <div key={`empty-${idx}`} />;
                                const isToday = cell.iso === todayIso;
                                const hasDeadline = deadlineDates.has(cell.iso);
                                const dayEvents = eventsByDate.get(cell.iso) || [];
                                const isSelected = selectedDay === cell.iso;
                                return (
                                    <button
                                        key={cell.iso}
                                        type="button"
                                        onClick={() => handleDayCellClick(cell.iso)}
                                        className={`relative h-9 rounded-lg text-xs font-mono transition flex flex-col items-center justify-center ${
                                            isSelected
                                                ? 'cima-btn-primary font-semibold'
                                                : isToday
                                                    ? 'cima-active-pill text-white font-semibold'
                                                    : 'text-zinc-300 hover:bg-white/[0.06]'
                                        }`}
                                    >
                                        <span>{cell.day}</span>
                                        {(hasDeadline || dayEvents.length > 0) && (
                                            <div className="flex items-center gap-0.5 absolute bottom-1">
                                                {hasDeadline && (
                                                    <span
                                                        className={`w-1.5 h-1.5 rounded-full ${
                                                            isSelected
                                                                ? 'bg-white'
                                                                : 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]'
                                                        }`}
                                                    />
                                                )}
                                                {dayEvents.slice(0, 3).map((ev) => (
                                                    <span
                                                        key={ev.id}
                                                        className="w-1.5 h-1.5 rounded-full"
                                                        style={{
                                                            backgroundColor: isSelected
                                                                ? '#ffffff'
                                                                : ev.color ||
                                                                  CALENDAR_CATEGORY_META[ev.category].color,
                                                            opacity: ev.completed ? 0.45 : 1,
                                                        }}
                                                    />
                                                ))}
                                            </div>
                                        )}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="pt-3 border-t border-white/[0.08] space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                                    {selectedDay
                                        ? `${t.calendar.dayDetail} (${selectedDay})`
                                        : t.calendar.eventsAndDeadlines}
                                </span>
                                <div className="flex items-center gap-2">
                                    {selectedDay && (
                                        <button
                                            type="button"
                                            onClick={() => openCreateEventModal(selectedDay)}
                                            title={t.calendar.addDate}
                                            className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-white/[0.08] transition"
                                        >
                                            <Plus className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                    <span className="text-[10px] font-mono text-zinc-500">
                                        <AnimatedNumber value={visibleScheduleItems.length} />
                                    </span>
                                </div>
                            </div>

                            {visibleScheduleItems.length > 0 ? (
                                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                                    {visibleScheduleItems.map((entry) => {
                                        if (entry.entryType === 'deadline') {
                                            const item = entry.item;
                                            const badge = formatRelativeBadge(item.deadline);
                                            return (
                                                <motion.button
                                                    key={`deadline-${item.kind}-${item.id}`}
                                                    whileHover={{ y: -2 }}
                                                    whileTap={{ scale: 0.98 }}
                                                    transition={SPRING_TACTILE}
                                                    onClick={() => onSelectProject(item.project_id)}
                                                    className="w-full text-left px-3 py-2 rounded-xl glass-inset glass-inset-interactive flex items-center justify-between gap-2"
                                                >
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                                                            <p className="text-xs text-zinc-100 truncate">
                                                                {item.title}
                                                            </p>
                                                        </div>
                                                        <p className="text-[10px] text-zinc-500 truncate pl-3.5">
                                                            {item.kind === 'project'
                                                                ? t.dashboard.projectKind
                                                                : item.project_name}{' '}
                                                            · {item.deadline}
                                                        </p>
                                                    </div>
                                                    <span
                                                        className={`text-[10px] font-mono px-2 py-0.5 rounded-full border shrink-0 ${badge.cls}`}
                                                    >
                                                        {badge.text}
                                                    </span>
                                                </motion.button>
                                            );
                                        }

                                        const ev = entry.event;
                                        const catMeta = CALENDAR_CATEGORY_META[ev.category];
                                        const CatIcon = catMeta.icon;
                                        const evColor = ev.color || catMeta.color;
                                        const badge = formatRelativeBadge(ev.event_date);

                                        return (
                                            <div
                                                key={`event-${ev.id}`}
                                                className="group px-3 py-2 rounded-xl glass-inset flex items-start justify-between gap-2"
                                            >
                                                <div className="flex items-start gap-2 min-w-0 flex-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleEventCompleted(ev)}
                                                        className="mt-0.5 shrink-0 text-zinc-400 hover:text-emerald-400 transition"
                                                        title={t.calendar.markCompleted}
                                                    >
                                                        {ev.completed ? (
                                                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                                        ) : (
                                                            <Circle className="w-3.5 h-3.5" />
                                                        )}
                                                    </button>

                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <span
                                                                className="w-2 h-2 rounded-full shrink-0"
                                                                style={{ backgroundColor: evColor }}
                                                            />
                                                            <span
                                                                className={`text-xs font-medium truncate ${
                                                                    ev.completed
                                                                        ? 'line-through text-zinc-500'
                                                                        : 'text-zinc-100'
                                                                }`}
                                                            >
                                                                {ev.title}
                                                            </span>
                                                            <span
                                                                className="inline-flex items-center gap-1 text-[9px] font-medium px-1.5 py-0.2 rounded-full border shrink-0"
                                                                style={{
                                                                    color: evColor,
                                                                    borderColor: `${evColor}55`,
                                                                    backgroundColor: `${evColor}18`,
                                                                }}
                                                            >
                                                                <CatIcon className="w-2.5 h-2.5" />
                                                                {calendarCategoryLabel(ev.category)}
                                                            </span>
                                                        </div>

                                                        <div className="flex items-center gap-2 text-[10px] text-zinc-500 mt-0.5 flex-wrap">
                                                            <span className="font-mono">{ev.event_date}</span>
                                                            {ev.project_name && ev.project_id && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        onSelectProject(Number(ev.project_id))
                                                                    }
                                                                    className="hover:text-zinc-200 underline decoration-white/20 truncate"
                                                                >
                                                                    {ev.project_name}
                                                                </button>
                                                            )}
                                                            {ev.notes && (
                                                                <span className="truncate text-zinc-400">
                                                                    — {ev.notes}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-1 shrink-0">
                                                    <span
                                                        className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${badge.cls}`}
                                                    >
                                                        {badge.text}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditEventModal(ev)}
                                                        title={t.calendar.editTooltip}
                                                        className="opacity-0 group-hover:opacity-100 p-1 rounded text-zinc-400 hover:text-white transition"
                                                    >
                                                        <Pencil className="w-3 h-3" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteCalendarEvent(ev.id)}
                                                        title={t.calendar.deleteTooltip}
                                                        className="opacity-0 group-hover:opacity-100 p-1 rounded text-zinc-400 hover:text-red-400 transition"
                                                    >
                                                        <Trash2 className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="text-[11px] text-zinc-500 py-3 text-center">
                                    {t.calendar.noEvents}
                                </p>
                            )}
                        </div>
                    </div>
                );

            case 'quick_capture':
                return (
                    <form onSubmit={handleQuickNote} className="p-4 rounded-3xl glass-card space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                                <Plus className="w-3.5 h-3.5 cima-accent-icon" />
                                {t.dashboard.quickCapture}
                            </span>
                            <span className="text-[10px] text-zinc-500">{t.dashboard.withoutLeaving}</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            <select
                                value={quickProjectId}
                                onChange={(e) => setQuickProjectId(Number(e.target.value))}
                                className="px-2.5 py-1.5 rounded-xl glass-input text-xs outline-none"
                            >
                                {activeProjects.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name}
                                    </option>
                                ))}
                            </select>

                            <select
                                value={quickType}
                                onChange={(e) => setQuickType(e.target.value as NoteType)}
                                className="px-2.5 py-1.5 rounded-xl glass-input text-xs outline-none"
                            >
                                <option value="improvement">{t.noteType.improvement}</option>
                                <option value="bug">{t.noteType.bug}</option>
                                <option value="update">{t.noteType.update}</option>
                                <option value="general">{t.noteType.general}</option>
                            </select>
                        </div>

                        <input
                            value={quickContent}
                            onChange={(e) => setQuickContent(e.target.value)}
                            placeholder={t.dashboard.notePlaceholder}
                            className="w-full px-3 py-2 rounded-xl glass-input text-xs"
                        />

                        <div className="flex items-center justify-between gap-2">
                            <input
                                type="date"
                                value={quickDeadline}
                                onChange={(e) => setQuickDeadline(e.target.value)}
                                title={t.dashboard.deadlineOptionalTitle}
                                className="px-2.5 py-1.5 rounded-xl glass-input text-[11px] font-mono text-zinc-300"
                            />
                            <motion.button
                                type="submit"
                                whileTap={{ scale: 0.97 }}
                                transition={SPRING_TACTILE}
                                disabled={quickSaving || !quickContent.trim()}
                                className="px-3.5 py-1.5 rounded-xl cima-btn-primary text-xs font-medium disabled:opacity-40"
                            >
                                {t.dashboard.save}
                            </motion.button>
                        </div>
                    </form>
                );

            case 'recent_releases':
                return (
                    <div className="p-4 rounded-3xl glass-card space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                                <Rocket className="w-3.5 h-3.5 text-emerald-400" />
                                {t.dashboard.recentReleases}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-500">
                                <AnimatedNumber value={data?.recentReleases.length ?? 0} />
                            </span>
                        </div>

                        {data?.recentReleases.length ? (
                            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                                {data.recentReleases.map((r) => (
                                    <motion.button
                                        key={r.id}
                                        whileHover={{ y: -2 }}
                                        whileTap={{ scale: 0.98 }}
                                        transition={SPRING_TACTILE}
                                        onClick={() => onSelectProject(r.project_id)}
                                        className="w-full text-left px-3 py-2 rounded-xl glass-inset hover:border-emerald-500/40 transition space-y-0.5"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-medium text-white truncate">
                                                {r.project_name}
                                            </span>
                                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 shrink-0">
                                                {r.version}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-500">
                                            <span className="truncate">
                                                {r.title || t.dashboard.documentedUpdate}
                                            </span>
                                            <span className="font-mono shrink-0">{r.created_at.slice(0, 10)}</span>
                                        </div>
                                    </motion.button>
                                ))}
                            </div>
                        ) : (
                            <p className="text-[11px] text-zinc-500 py-4 text-center border border-dashed border-white/10 rounded-xl">
                                {t.dashboard.noReleases}
                            </p>
                        )}
                    </div>
                );

            case 'github_repos':
                return (
                    <div className="p-4 rounded-3xl glass-card space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                                <FolderGit2 className="w-3.5 h-3.5 cima-accent-icon" />
                                {t.dashboard.githubReposTitle}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-500">
                                {activeProjects.filter((p) => p.github_repo?.trim()).length}/
                                {activeProjects.length}
                            </span>
                        </div>

                        {activeProjects.length > 0 ? (
                            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                                {activeProjects.map((p) => {
                                    const hasRepo = Boolean(p.github_repo?.trim());
                                    const hasLocal = Boolean(p.local_path?.trim());
                                    return (
                                        <div
                                            key={p.id}
                                            className="px-3 py-2 rounded-xl glass-inset flex items-center justify-between gap-2"
                                        >
                                            <button
                                                type="button"
                                                onClick={() => onSelectProject(p.id)}
                                                className="min-w-0 text-left flex-1 hover:text-white"
                                            >
                                                <p className="text-xs font-medium text-zinc-100 truncate">
                                                    {p.name}
                                                </p>
                                                <p className="text-[10px] font-mono text-zinc-500 truncate">
                                                    {hasRepo ? p.github_repo : t.dashboard.unlinked}
                                                </p>
                                            </button>

                                            <div className="flex items-center gap-1.5 shrink-0">
                                                {hasLocal && (
                                                    <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-300 border border-white/10">
                                                        <HardDrive className="w-2.5 h-2.5" />
                                                        {t.dashboard.localLinked}
                                                    </span>
                                                )}
                                                {hasRepo && (
                                                    <a
                                                        href={`https://github.com/${p.github_repo}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full cima-accent-badge hover:brightness-110 transition"
                                                    >
                                                        <GitBranch className="w-2.5 h-2.5" />
                                                        {t.dashboard.githubLinked}
                                                        <ExternalLink className="w-2.5 h-2.5" />
                                                    </a>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <p className="text-[11px] text-zinc-500 py-4 text-center border border-dashed border-white/10 rounded-xl">
                                {t.dashboard.noLinkedRepos}
                            </p>
                        )}
                    </div>
                );

            case 'recent_projects':
                return (
                    <div className="p-3 rounded-2xl glass-shell flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2 px-2">
                            <FolderKanban className="w-4 h-4 cima-accent-icon" />
                            <span className="text-xs font-medium text-zinc-300">
                                {t.dashboard.continueWhereLeft}
                            </span>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap flex-1 justify-end">
                            {(data?.recentProjects ?? projects.slice(0, 4)).map((p) => (
                                <motion.div
                                    key={p.id}
                                    whileHover={{ y: -3 }}
                                    transition={SPRING_TACTILE}
                                    className="flex items-center gap-1 rounded-xl glass-inset glass-inset-interactive p-1 pl-3"
                                >
                                    <button
                                        type="button"
                                        onClick={() => onSelectProject(p.id)}
                                        className="flex items-center gap-2 text-xs text-zinc-200 hover:text-white pr-1"
                                    >
                                        <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[p.status]}`} />
                                        <span className="font-medium">{p.name}</span>
                                        <span className="text-[10px] font-mono cima-accent-text opacity-85">
                                            {p.version}
                                        </span>
                                        <ArrowUpRight className="w-3 h-3 text-zinc-500" />
                                    </button>
                                    {p.local_path && (
                                        <motion.button
                                            type="button"
                                            whileTap={{ scale: 0.94 }}
                                            onClick={() => api.openProjectLocal(p.id, 'ide')}
                                            title={`${t.dashboard.openInIde} ${ideDisplayName}: ${p.name}`}
                                            className="p-1.5 rounded-lg glass-pill cima-accent-text hover:text-white"
                                        >
                                            <Terminal className="w-3 h-3" />
                                        </motion.button>
                                    )}
                                </motion.div>
                            ))}
                        </div>
                    </div>
                );
        }
    };

    return (
        <motion.div
            variants={staggerContainer(0.04)}
            initial="initial"
            animate="animate"
            className="flex flex-col gap-4 max-w-[1550px] mx-auto pb-4"
        >
            {/* Barra de edición del Dashboard */}
            <div className="flex items-center justify-end gap-2">
                {editMode && (
                    <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={resetWidgetLayout}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-pill text-xs text-zinc-300 hover:text-white"
                    >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {t.dashboard.resetLayout}
                    </motion.button>
                )}

                <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setEditMode((v) => !v)}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                        editMode
                            ? 'cima-btn-primary'
                            : 'glass-pill text-zinc-300 hover:text-white'
                    }`}
                >
                    {editMode ? (
                        <Check className="w-3.5 h-3.5" />
                    ) : (
                        <SlidersHorizontal className="w-3.5 h-3.5 cima-accent-icon" />
                    )}
                    {editMode ? t.dashboard.doneEditing : t.dashboard.editDashboard}
                </motion.button>
            </div>

            {/* Catálogo de widgets en modo edición */}
            <AnimatePresence initial={false}>
                {editMode && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                    >
                        <div className="p-4 rounded-2xl glass-shell space-y-2.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-xs font-semibold text-white">
                                    {t.dashboard.widgetCatalogTitle}
                                </span>
                                <span className="text-[11px] text-zinc-400">
                                    {t.dashboard.widgetCatalogHint}
                                </span>
                            </div>

                            <div className="flex flex-wrap gap-2">
                                {widgetConfig.map((item) => (
                                    <motion.button
                                        key={item.id}
                                        type="button"
                                        whileTap={{ scale: 0.96 }}
                                        onClick={() => toggleWidgetVisibility(item.id)}
                                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition ${
                                            item.visible
                                                ? 'cima-active-pill text-white'
                                                : 'glass-pill text-zinc-400 hover:text-white'
                                        }`}
                                    >
                                        {item.visible ? (
                                            <Check className="w-3.5 h-3.5 cima-accent-icon" />
                                        ) : (
                                            <Plus className="w-3.5 h-3.5" />
                                        )}
                                        {widgetLabel(item.id)}
                                    </motion.button>
                                ))}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Grilla compacta por columnas independientes */}
            {visibleWidgets.length > 0 ? (
                <div className="flex flex-col gap-4">
                    {dockFirst && recentProjectsWidget && (
                        <div
                            className={`relative space-y-2 rounded-3xl transition ${
                                editMode ? 'ring-1 ring-white/10 p-1' : ''
                            }`}
                        >
                            {editMode && (
                                <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-2xl glass-inset text-[11px]">
                                    <span className="flex items-center gap-1.5 text-zinc-200 font-medium truncate">
                                        <GripVertical className="w-3.5 h-3.5 cima-accent-icon shrink-0" />
                                        {widgetLabel('recent_projects')}
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => moveDockPosition(false)}
                                            title={t.dashboard.moveDown}
                                            className="p-1 rounded-lg hover:bg-white/[0.08] text-zinc-300 transition"
                                        >
                                            <ChevronDown className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => toggleWidgetVisibility('recent_projects')}
                                            title={t.dashboard.hideWidget}
                                            className="p-1 rounded-lg hover:bg-red-500/20 text-zinc-400 hover:text-red-300 transition"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            )}
                            {renderWidgetBody('recent_projects')}
                        </div>
                    )}

                    {cardWidgets.length > 0 && (
                        <div
                            className={`grid gap-4 items-start ${
                                colCount === 3
                                    ? 'grid-cols-3'
                                    : colCount === 2
                                      ? 'grid-cols-2'
                                      : 'grid-cols-1'
                            }`}
                        >
                            {Array.from({ length: colCount }, (_, colIndex) => {
                                const colItems = cardWidgets
                                    .map((w, flatIdx) => ({ widget: w, flatIdx }))
                                    .filter(({ flatIdx }) => flatIdx % colCount === colIndex);

                                return (
                                    <div key={`col-${colIndex}`} className="flex flex-col gap-4 min-w-0">
                                        {colItems.map(({ widget: w, flatIdx }) => {
                                            const isDropTarget =
                                                dragOverId === w.id && draggingId !== w.id;
                                            const canMovePrev = flatIdx > 0;
                                            const canMoveNext = flatIdx < cardWidgets.length - 1;
                                            const canMoveUp = flatIdx - colCount >= 0;
                                            const canMoveDown = flatIdx + colCount < cardWidgets.length;

                                            return (
                                                <motion.div
                                                    key={w.id}
                                                    layout
                                                    variants={staggerItem}
                                                    draggable={editMode}
                                                    onDragStart={() => setDraggingId(w.id)}
                                                    onDragOver={(e) => {
                                                        if (!editMode) return;
                                                        e.preventDefault();
                                                        if (dragOverId !== w.id) setDragOverId(w.id);
                                                    }}
                                                    onDrop={(e) => {
                                                        if (!editMode) return;
                                                        e.preventDefault();
                                                        if (draggingId) reorderWidgetByDrop(draggingId, w.id);
                                                        setDraggingId(null);
                                                        setDragOverId(null);
                                                    }}
                                                    onDragEnd={() => {
                                                        setDraggingId(null);
                                                        setDragOverId(null);
                                                    }}
                                                    className={`relative space-y-2 rounded-3xl transition ${
                                                        isDropTarget
                                                            ? 'ring-2 ring-white/40 bg-white/[0.03] p-1'
                                                            : editMode
                                                              ? 'ring-1 ring-white/10 p-1'
                                                              : ''
                                                    }`}
                                                >
                                                    {editMode && (
                                                        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-2xl glass-inset text-[11px] cursor-grab active:cursor-grabbing">
                                                            <span className="flex items-center gap-1.5 text-zinc-200 font-medium truncate">
                                                                <GripVertical className="w-3.5 h-3.5 cima-accent-icon shrink-0" />
                                                                {widgetLabel(w.id)}
                                                            </span>
                                                            <div className="flex items-center gap-0.5 shrink-0">
                                                                {colCount > 1 && (
                                                                    <>
                                                                        <button
                                                                            type="button"
                                                                            disabled={!canMoveUp}
                                                                            onClick={() =>
                                                                                moveCardWidgetByOffset(
                                                                                    w.id,
                                                                                    -colCount
                                                                                )
                                                                            }
                                                                            title={t.dashboard.moveUp}
                                                                            className="p-1 rounded-lg hover:bg-white/[0.08] text-zinc-300 disabled:opacity-30 transition"
                                                                        >
                                                                            <ChevronUp className="w-3.5 h-3.5" />
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            disabled={!canMoveDown}
                                                                            onClick={() =>
                                                                                moveCardWidgetByOffset(
                                                                                    w.id,
                                                                                    colCount
                                                                                )
                                                                            }
                                                                            title={t.dashboard.moveDown}
                                                                            className="p-1 rounded-lg hover:bg-white/[0.08] text-zinc-300 disabled:opacity-30 transition"
                                                                        >
                                                                            <ChevronDown className="w-3.5 h-3.5" />
                                                                        </button>
                                                                    </>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    disabled={!canMovePrev}
                                                                    onClick={() =>
                                                                        moveCardWidgetByOffset(w.id, -1)
                                                                    }
                                                                    title={t.dashboard.movePrev}
                                                                    className="p-1 rounded-lg hover:bg-white/[0.08] text-zinc-300 disabled:opacity-30 transition"
                                                                >
                                                                    <ChevronLeft className="w-3.5 h-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={!canMoveNext}
                                                                    onClick={() =>
                                                                        moveCardWidgetByOffset(w.id, 1)
                                                                    }
                                                                    title={t.dashboard.moveNext}
                                                                    className="p-1 rounded-lg hover:bg-white/[0.08] text-zinc-300 disabled:opacity-30 transition"
                                                                >
                                                                    <ChevronRight className="w-3.5 h-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        toggleWidgetVisibility(w.id)
                                                                    }
                                                                    title={t.dashboard.hideWidget}
                                                                    className="p-1 rounded-lg hover:bg-red-500/20 text-zinc-400 hover:text-red-300 transition"
                                                                >
                                                                    <X className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {renderWidgetBody(w.id)}
                                                </motion.div>
                                            );
                                        })}
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {!dockFirst && recentProjectsWidget && (
                        <div
                            className={`relative space-y-2 rounded-3xl transition ${
                                editMode ? 'ring-1 ring-white/10 p-1' : ''
                            }`}
                        >
                            {editMode && (
                                <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-2xl glass-inset text-[11px]">
                                    <span className="flex items-center gap-1.5 text-zinc-200 font-medium truncate">
                                        <GripVertical className="w-3.5 h-3.5 cima-accent-icon shrink-0" />
                                        {widgetLabel('recent_projects')}
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => moveDockPosition(true)}
                                            title={t.dashboard.moveUp}
                                            className="p-1 rounded-lg hover:bg-white/[0.08] text-zinc-300 transition"
                                        >
                                            <ChevronUp className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => toggleWidgetVisibility('recent_projects')}
                                            title={t.dashboard.hideWidget}
                                            className="p-1 rounded-lg hover:bg-red-500/20 text-zinc-400 hover:text-red-300 transition"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            )}
                            {renderWidgetBody('recent_projects')}
                        </div>
                    )}
                </div>
            ) : (
                <div className="p-10 rounded-3xl glass-card text-center text-xs text-zinc-400">
                    {t.dashboard.emptyDashboard}
                </div>
            )}

            <CalendarEventModal
                open={eventModalOpen}
                initialDate={eventModalDate}
                editingEvent={editingEvent}
                projects={projects}
                onClose={() => setEventModalOpen(false)}
                onSaved={loadDashboard}
            />
        </motion.div>
    );
}
