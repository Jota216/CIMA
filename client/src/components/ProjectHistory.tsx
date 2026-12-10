import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { GitCommitHorizontal, RefreshCw, Tag } from 'lucide-react';
import { api, type CommitItem, type Project, type Release } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { SPRING_SNAPPY, SPRING_TACTILE, viewVariants } from '../lib/motion';

interface Props {
    project: Project;
    refreshKey: number;
}

export default function ProjectHistory({ project, refreshKey }: Props) {
    const { t } = useI18n();
    const [tab, setTab] = useState<'releases' | 'commits'>('releases');
    const [releases, setReleases] = useState<Release[]>([]);
    const [commits, setCommits] = useState<CommitItem[]>([]);
    const [commitSource, setCommitSource] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const loadAll = async () => {
        setLoading(true);
        try {
            const [relData, comData] = await Promise.all([
                api.getProjectReleases(project.id),
                api.getProjectCommits(project.id),
            ]);
            setReleases(relData || []);
            setCommits(comData.commits || []);
            setCommitSource(comData.source || null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAll();
    }, [project.id, project.local_path, project.github_repo, refreshKey]);

    return (
        <div className="p-4 rounded-3xl glass-card flex flex-col gap-3 flex-1 min-h-[280px]">
            <div className="flex items-center justify-between gap-2">
                <div className="inline-flex p-1 rounded-xl glass-inset">
                    <button
                        onClick={() => setTab('releases')}
                        className={`relative px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                            tab === 'releases' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                    >
                        {tab === 'releases' && (
                            <motion.span
                                layoutId="activeHistoryTab"
                                transition={SPRING_SNAPPY}
                                className="absolute inset-0 rounded-lg cima-active-pill"
                            />
                        )}
                        <span className="relative z-10 flex items-center gap-1.5">
                            <Tag className="w-3 h-3" />
                            {t.history.versions} ({releases.length})
                        </span>
                    </button>
                    <button
                        onClick={() => setTab('commits')}
                        className={`relative px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                            tab === 'commits' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                    >
                        {tab === 'commits' && (
                            <motion.span
                                layoutId="activeHistoryTab"
                                transition={SPRING_SNAPPY}
                                className="absolute inset-0 rounded-lg cima-active-pill"
                            />
                        )}
                        <span className="relative z-10 flex items-center gap-1.5">
                            <GitCommitHorizontal className="w-3 h-3" />
                            {t.history.commits} ({commits.length})
                        </span>
                    </button>
                </div>

                <motion.button
                    whileTap={{ scale: 0.94 }}
                    onClick={loadAll}
                    title={t.history.refreshTitle}
                    className="p-1.5 rounded-lg glass-pill text-zinc-400 hover:text-white"
                >
                    <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                </motion.button>
            </div>

            <div className="flex-1 overflow-y-auto pr-1 max-h-[340px]">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={tab}
                        variants={viewVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        className="space-y-2"
                    >
                        {tab === 'releases' ? (
                            releases.length ? (
                                releases.map((r) => (
                                    <motion.div
                                        key={r.id}
                                        whileHover={{ y: -2 }}
                                        transition={SPRING_TACTILE}
                                        className="p-3 rounded-xl glass-inset glass-inset-interactive space-y-1.5"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-full cima-accent-badge">
                                                {r.version}
                                            </span>
                                            <span className="text-[10px] font-mono text-zinc-500">
                                                {r.created_at.slice(0, 10)}
                                            </span>
                                        </div>
                                        {r.title && <p className="text-xs font-medium text-zinc-100">{r.title}</p>}
                                        {r.summary && <p className="text-[11px] text-zinc-400">{r.summary}</p>}
                                        {r.notes?.length > 0 && (
                                            <ul className="pt-1.5 border-t border-white/[0.06] space-y-1">
                                                {r.notes.map((n) => (
                                                    <li key={n.id} className="text-[11px] text-zinc-300 flex items-start gap-1.5">
                                                        <span className="cima-accent-text mt-0.5">•</span>
                                                        <span>{n.content}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </motion.div>
                                ))
                            ) : (
                                <p className="text-xs text-zinc-500 py-8 text-center border border-dashed border-white/10 rounded-xl px-4">
                                    {t.history.noReleases}
                                </p>
                            )
                        ) : commits.length ? (
                            <>
                                {commitSource && (
                                    <p className="text-[10px] font-mono text-zinc-500 px-1">
                                        {t.history.sourcePrefix}{' '}
                                        {commitSource === 'local' ? t.history.sourceLocal : t.history.sourceGithub}
                                    </p>
                                )}
                                {commits.map((c) => (
                                    <motion.div
                                        key={c.hash}
                                        whileHover={{ y: -2 }}
                                        transition={SPRING_TACTILE}
                                        className="px-3 py-2.5 rounded-xl glass-inset glass-inset-interactive space-y-1"
                                    >
                                        <p className="text-xs text-zinc-100 leading-snug">{c.message}</p>
                                        <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
                                            <span className="cima-accent-text opacity-85">{c.hash}</span>
                                            <span>
                                                {c.author} · {c.date}
                                            </span>
                                        </div>
                                    </motion.div>
                                ))}
                            </>
                        ) : (
                            <p className="text-xs text-zinc-500 py-8 text-center border border-dashed border-white/10 rounded-xl px-4">
                                {t.history.noCommits}
                            </p>
                        )}
                    </motion.div>
                </AnimatePresence>
            </div>
        </div>
    );
}
