import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    Bell,
    Calendar as CalendarIcon,
    CheckSquare,
    FlaskConical,
    PackageCheck,
    Sparkles,
    Trash2,
    X,
} from 'lucide-react';
import {
    api,
    type CalendarEvent,
    type CalendarEventCategory,
    type Project,
} from '../lib/api';
import { useI18n } from '../lib/i18n';
import { SPRING_TACTILE, modalBackdropVariants, modalPanelVariants } from '../lib/motion';

export const CALENDAR_CATEGORY_META: Record<
    CalendarEventCategory,
    { color: string; icon: typeof FlaskConical }
> = {
    prueba: { color: '#f43f5e', icon: FlaskConical },
    tarea: { color: '#38bdf8', icon: CheckSquare },
    entrega: { color: '#f59e0b', icon: PackageCheck },
    recordatorio: { color: '#a855f7', icon: Bell },
    otro: { color: '#10b981', icon: Sparkles },
};

const COLOR_SWATCHES = ['#f43f5e', '#38bdf8', '#f59e0b', '#a855f7', '#10b981', '#ec4899'];

interface Props {
    open: boolean;
    initialDate: string;
    editingEvent: CalendarEvent | null;
    projects: Project[];
    onClose: () => void;
    onSaved: () => Promise<void> | void;
}

export default function CalendarEventModal({
    open,
    initialDate,
    editingEvent,
    projects,
    onClose,
    onSaved,
}: Props) {
    const { t, calendarCategoryLabel } = useI18n();
    const [title, setTitle] = useState('');
    const [eventDate, setEventDate] = useState(initialDate);
    const [category, setCategory] = useState<CalendarEventCategory>('tarea');
    const [color, setColor] = useState(CALENDAR_CATEGORY_META.tarea.color);
    const [projectId, setProjectId] = useState('');
    const [notes, setNotes] = useState('');
    const [completed, setCompleted] = useState(false);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!open) return;
        setError('');
        if (editingEvent) {
            setTitle(editingEvent.title);
            setEventDate(editingEvent.event_date);
            setCategory(editingEvent.category);
            setColor(editingEvent.color || CALENDAR_CATEGORY_META[editingEvent.category].color);
            setProjectId(editingEvent.project_id ?? '');
            setNotes(editingEvent.notes || '');
            setCompleted(Boolean(editingEvent.completed));
        } else {
            setTitle('');
            setEventDate(initialDate);
            setCategory('tarea');
            setColor(CALENDAR_CATEGORY_META.tarea.color);
            setProjectId('');
            setNotes('');
            setCompleted(false);
        }
    }, [open, editingEvent, initialDate]);

    const handleCategorySelect = (nextCat: CalendarEventCategory) => {
        const prevDefault = CALENDAR_CATEGORY_META[category].color;
        setCategory(nextCat);
        if (!editingEvent || color.toLowerCase() === prevDefault.toLowerCase()) {
            setColor(CALENDAR_CATEGORY_META[nextCat].color);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim() || !eventDate.trim()) return;
        setSaving(true);
        setError('');
        try {
            const payload = {
                title: title.trim(),
                event_date: eventDate.trim(),
                category,
                color: color.trim() || CALENDAR_CATEGORY_META[category].color,
                notes: notes.trim(),
                project_id: projectId.trim() ? projectId.trim() : null,
                completed: completed ? 1 : 0,
            };

            const res = editingEvent
                ? await api.updateCalendarEvent(editingEvent.id, payload)
                : await api.createCalendarEvent(payload);

            if (res.error) {
                setError(res.error);
                return;
            }
            await onSaved();
            onClose();
        } catch {
            setError('Error al guardar la fecha.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!editingEvent || deleting) return;
        setDeleting(true);
        try {
            await api.deleteCalendarEvent(editingEvent.id);
            await onSaved();
            onClose();
        } finally {
            setDeleting(false);
        }
    };

    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    variants={modalBackdropVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    onClick={onClose}
                    className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-4"
                >
                    <motion.form
                        variants={modalPanelVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        onSubmit={handleSubmit}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-3xl glass-modal p-5 space-y-4"
                    >
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <CalendarIcon className="w-4 h-4 cima-accent-icon" />
                                <h3 className="text-sm font-semibold text-white">
                                    {editingEvent
                                        ? t.calendar.editEventTitle
                                        : t.calendar.newEventTitle}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={onClose}
                                className="text-zinc-400 hover:text-white transition"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="space-y-3">
                            <input
                                autoFocus
                                required
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder={t.calendar.eventTitlePlaceholder}
                                className="w-full px-3.5 py-2 rounded-xl glass-input text-sm"
                            />

                            <div className="grid grid-cols-2 gap-2.5">
                                <label className="space-y-1">
                                    <span className="text-[11px] text-zinc-400 block">
                                        {t.calendar.dateLabel}
                                    </span>
                                    <input
                                        type="date"
                                        required
                                        value={eventDate}
                                        onChange={(e) => setEventDate(e.target.value)}
                                        className="w-full px-3 py-1.5 rounded-xl glass-input text-xs font-mono text-zinc-200"
                                    />
                                </label>

                                <label className="space-y-1">
                                    <span className="text-[11px] text-zinc-400 block">
                                        {t.calendar.projectOptionalLabel}
                                    </span>
                                    <select
                                        value={projectId}
                                        onChange={(e) => setProjectId(e.target.value)}
                                        className="w-full px-2.5 py-1.5 rounded-xl glass-input text-xs outline-none"
                                    >
                                        <option value="">{t.calendar.noProjectOption}</option>
                                        {projects.map((p) => (
                                            <option key={p.id} value={String(p.id)}>
                                                {p.name}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>

                            <div className="space-y-1.5">
                                <span className="text-[11px] text-zinc-400 block">
                                    {t.calendar.categoryLabel}
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {(Object.keys(CALENDAR_CATEGORY_META) as CalendarEventCategory[]).map(
                                        (cat) => {
                                            const meta = CALENDAR_CATEGORY_META[cat];
                                            const Icon = meta.icon;
                                            const active = category === cat;
                                            return (
                                                <motion.button
                                                    key={cat}
                                                    type="button"
                                                    whileTap={{ scale: 0.96 }}
                                                    transition={SPRING_TACTILE}
                                                    onClick={() => handleCategorySelect(cat)}
                                                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-medium border transition ${
                                                        active
                                                            ? 'cima-active-pill text-white'
                                                            : 'glass-pill text-zinc-300 hover:text-white'
                                                    }`}
                                                >
                                                    <Icon
                                                        className="w-3 h-3"
                                                        style={{ color: meta.color }}
                                                    />
                                                    {calendarCategoryLabel(cat)}
                                                </motion.button>
                                            );
                                        }
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl glass-inset">
                                <span className="text-xs text-zinc-300">{t.calendar.colorLabel}</span>
                                <div className="flex items-center gap-1.5">
                                    {COLOR_SWATCHES.map((swatch) => (
                                        <button
                                            key={swatch}
                                            type="button"
                                            onClick={() => setColor(swatch)}
                                            className={`w-4 h-4 rounded-full transition ${
                                                color.toLowerCase() === swatch.toLowerCase()
                                                    ? 'ring-2 ring-white scale-110'
                                                    : 'opacity-75 hover:opacity-100'
                                            }`}
                                            style={{ backgroundColor: swatch }}
                                        />
                                    ))}
                                    <input
                                        type="color"
                                        value={color}
                                        onChange={(e) => setColor(e.target.value)}
                                        className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer ml-1"
                                    />
                                </div>
                            </div>

                            <textarea
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder={t.calendar.notesOptionalPlaceholder}
                                rows={2}
                                className="w-full px-3.5 py-2 rounded-xl glass-input text-xs resize-none"
                            />

                            {editingEvent && (
                                <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer px-1">
                                    <input
                                        type="checkbox"
                                        checked={completed}
                                        onChange={(e) => setCompleted(e.target.checked)}
                                        className="accent-emerald-500 rounded"
                                    />
                                    {t.calendar.markCompleted}
                                </label>
                            )}

                            {error && (
                                <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2">
                                    {error}
                                </p>
                            )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                            {editingEvent ? (
                                <button
                                    type="button"
                                    onClick={handleDelete}
                                    disabled={deleting}
                                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300 hover:bg-red-500/25 transition disabled:opacity-50"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    {t.calendar.deleteEvent}
                                </button>
                            ) : (
                                <div />
                            )}

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="px-3.5 py-1.5 rounded-xl text-xs text-zinc-400 hover:text-white transition"
                                >
                                    {t.calendar.cancel}
                                </button>
                                <motion.button
                                    whileTap={{ scale: 0.97 }}
                                    type="submit"
                                    disabled={saving || !title.trim() || !eventDate.trim()}
                                    className="px-4 py-1.5 rounded-xl cima-btn-primary text-xs font-medium disabled:opacity-50"
                                >
                                    {editingEvent ? t.calendar.saveChanges : t.calendar.createEvent}
                                </motion.button>
                            </div>
                        </div>
                    </motion.form>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
