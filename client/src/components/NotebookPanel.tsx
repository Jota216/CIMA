import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ExternalLink, Link2, Pencil, Sparkles, Unlink, X } from 'lucide-react';
import { api, type Project } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { SPRING_TACTILE } from '../lib/motion';

interface Props {
    project: Project;
    onUpdated: () => Promise<void>;
}

export default function NotebookPanel({ project, onUpdated }: Props) {
    const { t } = useI18n();
    const savedUrl = project.gemini_notebook_url?.trim() || '';
    const [urlInput, setUrlInput] = useState(savedUrl);
    const [isEditing, setIsEditing] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        setUrlInput(project.gemini_notebook_url?.trim() || '');
        setIsEditing(false);
    }, [project.id, project.gemini_notebook_url]);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = urlInput.trim();
        if (!trimmed || saving) return;

        setSaving(true);
        try {
            await api.updateProject(project.id, { gemini_notebook_url: trimmed });
            setIsEditing(false);
            await onUpdated();
        } finally {
            setSaving(false);
        }
    };

    const handleUnlink = async () => {
        if (saving) return;
        setSaving(true);
        try {
            await api.updateProject(project.id, { gemini_notebook_url: '' });
            setUrlInput('');
            setIsEditing(false);
            await onUpdated();
        } finally {
            setSaving(false);
        }
    };

    const openUrl = (targetUrl: string) => {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
    };

    return (
        <div className="p-5 rounded-3xl glass-card space-y-4">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 cima-accent-icon" />
                    <h2 className="text-sm font-semibold text-zinc-200">{t.notebook.title}</h2>
                </div>
                <span className="text-[11px] font-mono text-zinc-400 px-2.5 py-0.5 rounded-full glass-inset">
                    {savedUrl ? t.notebook.linked : t.notebook.notLinked}
                </span>
            </div>

            {savedUrl && !isEditing ? (
                <div className="p-4 rounded-2xl glass-inset space-y-4">
                    <div className="space-y-1.5">
                        <span className="text-[11px] uppercase tracking-wider text-zinc-400 font-medium">
                            {t.notebook.associatedWith} {project.name}
                        </span>
                        <p className="text-xs font-mono text-zinc-200 break-all bg-black/35 border border-white/10 rounded-xl px-3.5 py-2.5">
                            {savedUrl}
                        </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <motion.button
                            type="button"
                            whileTap={{ scale: 0.97 }}
                            transition={SPRING_TACTILE}
                            onClick={() => openUrl(savedUrl)}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl cima-btn-primary text-xs font-medium"
                        >
                            <ExternalLink className="w-3.5 h-3.5" />
                            {t.notebook.openInGemini}
                        </motion.button>

                        <div className="flex items-center gap-2">
                            <motion.button
                                type="button"
                                whileTap={{ scale: 0.97 }}
                                transition={SPRING_TACTILE}
                                onClick={() => {
                                    setUrlInput(savedUrl);
                                    setIsEditing(true);
                                }}
                                className="flex items-center gap-1.5 px-3 py-2 rounded-xl glass-pill text-xs text-zinc-200 hover:text-white"
                            >
                                <Pencil className="w-3.5 h-3.5" />
                                {t.notebook.editUrl}
                            </motion.button>
                            <motion.button
                                type="button"
                                whileTap={{ scale: 0.97 }}
                                transition={SPRING_TACTILE}
                                disabled={saving}
                                onClick={handleUnlink}
                                className="flex items-center gap-1.5 px-3 py-2 rounded-xl glass-pill text-xs text-zinc-400 hover:text-red-300 disabled:opacity-50"
                            >
                                <Unlink className="w-3.5 h-3.5" />
                                {t.notebook.unlink}
                            </motion.button>
                        </div>
                    </div>
                </div>
            ) : (
                <form
                    onSubmit={handleSave}
                    className="p-4 rounded-2xl glass-inset space-y-3"
                >
                    <div className="space-y-1">
                        <label className="text-xs font-medium text-zinc-200 flex items-center gap-1.5">
                            <Link2 className="w-3.5 h-3.5 cima-accent-icon" />
                            {t.notebook.urlLabel}
                        </label>
                        <p className="text-[11px] text-zinc-500">
                            {t.notebook.urlHelp}
                        </p>
                    </div>

                    <input
                        type="url"
                        required
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        placeholder="https://gemini.google.com/... o https://notebooklm.google.com/..."
                        className="w-full px-3.5 py-2 rounded-xl glass-input text-xs font-mono"
                    />

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                            <motion.button
                                type="submit"
                                whileTap={{ scale: 0.97 }}
                                transition={SPRING_TACTILE}
                                disabled={saving || !urlInput.trim()}
                                className="flex items-center gap-1.5 px-4 py-2 rounded-xl cima-btn-primary text-xs font-medium disabled:opacity-50"
                            >
                                <Link2 className="w-3.5 h-3.5" />
                                {isEditing ? t.notebook.saveUrl : t.notebook.linkNotebook}
                            </motion.button>

                            {isEditing && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setUrlInput(savedUrl);
                                        setIsEditing(false);
                                    }}
                                    className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs text-zinc-400 hover:text-white transition"
                                >
                                    <X className="w-3.5 h-3.5" />
                                    {t.notebook.cancel}
                                </button>
                            )}
                        </div>

                        <motion.button
                            type="button"
                            whileTap={{ scale: 0.97 }}
                            transition={SPRING_TACTILE}
                            onClick={() => openUrl('https://gemini.google.com/app')}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl glass-pill text-xs text-zinc-200 hover:text-white"
                        >
                            <ExternalLink className="w-3.5 h-3.5 cima-accent-icon" />
                            {t.notebook.openGeminiApp}
                        </motion.button>
                    </div>
                </form>
            )}
        </div>
    );
}
