import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Globe, ImagePlus, Palette, RotateCcw, Settings, Sparkles, Terminal, X } from 'lucide-react';
import { api, type AiAgentId, type CimaSettings } from '../lib/api';
import { useI18n } from '../lib/i18n';
import {
    SPRING_TACTILE,
    modalBackdropVariants,
    modalPanelVariants,
} from '../lib/motion';
import {
    AI_AGENT_PRESETS,
    IDE_PRESETS,
    THEME_PRESETS,
    fileToIconPayload,
    hexToThemeColors,
    rgbToHex,
} from '../lib/settings';

interface Props {
    open: boolean;
    onClose: () => void;
    settings: CimaSettings;
    hasCustomIcon: boolean;
    logoUrl: string;
    onSettingsChange: (
        next: CimaSettings,
        meta?: { hasCustomIcon?: boolean; iconVersion?: number; winIconPath?: string }
    ) => void;
    onReset: () => Promise<void>;
}

export default function SettingsModal({
    open,
    onClose,
    settings,
    hasCustomIcon,
    logoUrl,
    onSettingsChange,
    onReset,
}: Props) {
    const { t } = useI18n();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const saveTimerRef = useRef<number | null>(null);
    const [uploadingIcon, setUploadingIcon] = useState(false);
    const [resetting, setResetting] = useState(false);
    const [iconError, setIconError] = useState('');
    const [customEditorInput, setCustomEditorInput] = useState(settings.ideCommand || 'antigravity');
    const [customEditorMode, setCustomEditorMode] = useState(() => {
        const current = (settings.ideCommand || 'antigravity').trim().toLowerCase();
        return !IDE_PRESETS.some((p) => p.command === current);
    });
    const [editorSaved, setEditorSaved] = useState(false);
    const savedBadgeTimerRef = useRef<number | null>(null);
    const [customAgentMode, setCustomAgentMode] = useState(
        () => settings.defaultAiAgent === 'custom'
    );
    const [customAgentName, setCustomAgentName] = useState(settings.customAiAgentName || '');
    const [customAgentUrl, setCustomAgentUrl] = useState(settings.customAiAgentUrl || '');
    const [agentSaved, setAgentSaved] = useState(false);
    const agentBadgeTimerRef = useRef<number | null>(null);

    useEffect(() => {
        if (!open) return;
        const current = (settings.ideCommand || 'antigravity').trim();
        setCustomEditorInput(current);
        setCustomEditorMode(!IDE_PRESETS.some((p) => p.command === current.toLowerCase()));
        setEditorSaved(false);
        setCustomAgentMode(settings.defaultAiAgent === 'custom');
        setCustomAgentName(settings.customAiAgentName || '');
        setCustomAgentUrl(settings.customAiAgentUrl || '');
        setAgentSaved(false);
    }, [open, settings.ideCommand, settings.defaultAiAgent, settings.customAiAgentName, settings.customAiAgentUrl]);

    const flashEditorSaved = () => {
        setEditorSaved(true);
        if (savedBadgeTimerRef.current !== null) {
            window.clearTimeout(savedBadgeTimerRef.current);
        }
        savedBadgeTimerRef.current = window.setTimeout(() => setEditorSaved(false), 1800);
    };

    const flashAgentSaved = () => {
        setAgentSaved(true);
        if (agentBadgeTimerRef.current !== null) {
            window.clearTimeout(agentBadgeTimerRef.current);
        }
        agentBadgeTimerRef.current = window.setTimeout(() => setAgentSaved(false), 1800);
    };

    const persistIdeCommand = async (cmd: string) => {
        const cleaned = cmd.replace(/^"|"$/g, '').trim() || 'antigravity';
        const res = await api.updateSettings({ ideCommand: cleaned }).catch(() => null);
        onSettingsChange(res?.settings ?? { ...settings, ideCommand: cleaned });
        flashEditorSaved();
    };

    const persistAiAgentPreset = async (agentId: Exclude<AiAgentId, 'custom'>) => {
        setCustomAgentMode(false);
        const res = await api.updateSettings({ defaultAiAgent: agentId }).catch(() => null);
        onSettingsChange(res?.settings ?? { ...settings, defaultAiAgent: agentId });
        flashAgentSaved();
    };

    const persistCustomAiAgent = async () => {
        const name = customAgentName.trim();
        const url = customAgentUrl.trim();
        if (!url) return;
        const patch = {
            defaultAiAgent: 'custom' as const,
            customAiAgentName: name,
            customAiAgentUrl: url,
        };
        const res = await api.updateSettings(patch).catch(() => null);
        onSettingsChange(res?.settings ?? { ...settings, ...patch });
        flashAgentSaved();
    };

    const schedulePersist = (partial: Partial<CimaSettings>) => {
        if (saveTimerRef.current !== null) {
            window.clearTimeout(saveTimerRef.current);
        }
        saveTimerRef.current = window.setTimeout(() => {
            api.updateSettings(partial).catch(() => {});
        }, 140);
    };

    const handleLanguageChange = async (language: 'es' | 'en') => {
        if (settings.language === language) return;
        const next = { ...settings, language };
        onSettingsChange(next);
        await api.updateSettings({ language }).catch(() => {});
    };

    const handleSelectPreset = async (preset: (typeof THEME_PRESETS)[number]) => {
        const patch = {
            accentRgb: preset.accentRgb,
            accentSoftRgb: preset.accentSoftRgb,
            tintRgb: preset.tintRgb,
        };
        onSettingsChange({ ...settings, ...patch });
        await api.updateSettings(patch).catch(() => {});
    };

    const handleColorInput = (hex: string) => {
        const patch = hexToThemeColors(hex);
        onSettingsChange({ ...settings, ...patch });
        schedulePersist(patch);
    };

    const handleOpacityChange = (value: number) => {
        const bgOpacity = Math.max(0.2, Math.min(0.9, Math.round(value * 100) / 100));
        onSettingsChange({ ...settings, bgOpacity });
        schedulePersist({ bgOpacity });
    };

    const handleIconFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        setUploadingIcon(true);
        setIconError('');
        try {
            const payload = await fileToIconPayload(file);
            const res = await api.uploadCustomIcon(payload);
            if (res.error) {
                setIconError(res.error);
                return;
            }
            onSettingsChange(res.settings, {
                hasCustomIcon: res.hasCustomIcon,
                iconVersion: res.iconVersion,
                winIconPath: res.winIconPath,
            });
            if (window.cimaElectron?.setWindowIcon) {
                await window.cimaElectron.setWindowIcon(res.winIconPath || '');
            }
        } catch (err: any) {
            setIconError(err?.message || 'Error al subir la imagen.');
        } finally {
            setUploadingIcon(false);
        }
    };

    const handleResetClick = async () => {
        setResetting(true);
        setIconError('');
        try {
            await onReset();
        } finally {
            setResetting(false);
        }
    };

    const currentHex = rgbToHex(settings.accentRgb);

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
                    <motion.div
                        variants={modalPanelVariants}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-xl rounded-3xl glass-modal p-6 space-y-5 max-h-[88vh] overflow-y-auto"
                    >
                        {/* Cabecera */}
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-2xl cima-accent-badge">
                                    <Settings className="w-4 h-4" />
                                </div>
                                <div>
                                    <h2 className="text-base font-semibold text-white">{t.settings.title}</h2>
                                    <p className="text-xs text-zinc-400">{t.settings.subtitle}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={onClose}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Sección 1: Idioma */}
                        <section className="p-4 rounded-2xl glass-inset space-y-3">
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                                <div className="flex items-center gap-2">
                                    <Globe className="w-4 h-4 cima-accent-icon" />
                                    <div>
                                        <h3 className="text-xs font-semibold text-zinc-100">
                                            {t.settings.languageTitle}
                                        </h3>
                                        <p className="text-[11px] text-zinc-400">{t.settings.languageDesc}</p>
                                    </div>
                                </div>

                                <div className="inline-flex p-1 rounded-xl bg-black/30 border border-white/10">
                                    {(['es', 'en'] as const).map((lang) => {
                                        const active = settings.language === lang;
                                        return (
                                            <motion.button
                                                key={lang}
                                                type="button"
                                                whileTap={{ scale: 0.96 }}
                                                onClick={() => handleLanguageChange(lang)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                                                    active
                                                        ? 'cima-active-pill text-white'
                                                        : 'text-zinc-400 hover:text-zinc-200'
                                                }`}
                                            >
                                                {lang === 'es' ? 'Español (ES)' : 'English (EN)'}
                                            </motion.button>
                                        );
                                    })}
                                </div>
                            </div>
                        </section>

                        {/* Sección 2: Apariencia y Colores */}
                        <section className="p-4 rounded-2xl glass-inset space-y-4">
                            <div className="flex items-center gap-2">
                                <Palette className="w-4 h-4 cima-accent-icon" />
                                <div>
                                    <h3 className="text-xs font-semibold text-zinc-100">
                                        {t.settings.appearanceTitle}
                                    </h3>
                                    <p className="text-[11px] text-zinc-400">{t.settings.appearanceDesc}</p>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <span className="text-[11px] font-medium text-zinc-300">
                                    {t.settings.presetsLabel}
                                </span>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    {THEME_PRESETS.map((preset) => {
                                        const isSelected =
                                            settings.accentRgb === preset.accentRgb &&
                                            settings.tintRgb === preset.tintRgb;
                                        return (
                                            <motion.button
                                                key={preset.id}
                                                type="button"
                                                whileHover={{ y: -2 }}
                                                whileTap={{ scale: 0.97 }}
                                                transition={SPRING_TACTILE}
                                                onClick={() => handleSelectPreset(preset)}
                                                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-left transition ${
                                                    isSelected
                                                        ? 'cima-active-pill text-white'
                                                        : 'glass-pill text-zinc-300 hover:text-white'
                                                }`}
                                            >
                                                <span
                                                    className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/25"
                                                    style={{
                                                        background: `linear-gradient(135deg, rgb(${preset.accentRgb}), rgb(${preset.accentSoftRgb}))`,
                                                        boxShadow: `0 0 10px rgba(${preset.accentRgb}, 0.55)`,
                                                    }}
                                                />
                                                <span className="truncate">
                                                    {settings.language === 'en' ? preset.nameEn : preset.nameEs}
                                                </span>
                                            </motion.button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-black/25 border border-white/10 cursor-pointer">
                                    <span className="text-xs text-zinc-200">{t.settings.customColorLabel}</span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[11px] font-mono text-zinc-400 uppercase">
                                            {currentHex}
                                        </span>
                                        <input
                                            type="color"
                                            value={currentHex}
                                            onChange={(e) => handleColorInput(e.target.value)}
                                            className="w-7 h-7 rounded-lg bg-transparent border-0 cursor-pointer"
                                        />
                                    </div>
                                </label>

                                <div className="px-3.5 py-2.5 rounded-xl bg-black/25 border border-white/10 space-y-1.5">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="text-zinc-200">{t.settings.opacityLabel}</span>
                                        <span className="font-mono cima-accent-text">
                                            {Math.round(settings.bgOpacity * 100)}%
                                        </span>
                                    </div>
                                    <input
                                        type="range"
                                        min={0.2}
                                        max={0.9}
                                        step={0.01}
                                        value={settings.bgOpacity}
                                        onChange={(e) => handleOpacityChange(Number(e.target.value))}
                                        className="w-full cima-range cursor-pointer"
                                    />
                                </div>
                            </div>
                            <p className="text-[11px] text-zinc-500">{t.settings.opacityHint}</p>
                        </section>

                        {/* Sección 3: Editor de código */}
                        <section className="p-4 rounded-2xl glass-inset space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <Terminal className="w-4 h-4 cima-accent-icon" />
                                    <div>
                                        <h3 className="text-xs font-semibold text-zinc-100">
                                            {t.settings.editorTitle}
                                        </h3>
                                        <p className="text-[11px] text-zinc-400">{t.settings.editorDesc}</p>
                                    </div>
                                </div>
                                {editorSaved && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-medium">
                                        <Check className="w-3 h-3" />
                                        {t.settings.savedBadge}
                                    </span>
                                )}
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                {IDE_PRESETS.map((preset) => {
                                    const active =
                                        !customEditorMode &&
                                        settings.ideCommand.trim().toLowerCase() === preset.command;
                                    return (
                                        <motion.button
                                            key={preset.id}
                                            type="button"
                                            whileHover={{ y: -2 }}
                                            whileTap={{ scale: 0.97 }}
                                            transition={SPRING_TACTILE}
                                            onClick={() => {
                                                setCustomEditorMode(false);
                                                setCustomEditorInput(preset.command);
                                                persistIdeCommand(preset.command);
                                            }}
                                            className={`px-3 py-2 rounded-xl text-left transition ${
                                                active
                                                    ? 'cima-active-pill text-white'
                                                    : 'glass-pill text-zinc-300 hover:text-white'
                                            }`}
                                        >
                                            <p className="text-xs font-medium truncate">{preset.label}</p>
                                            <p className="text-[10px] font-mono text-zinc-400 truncate">
                                                {preset.command}
                                            </p>
                                        </motion.button>
                                    );
                                })}

                                <motion.button
                                    type="button"
                                    whileHover={{ y: -2 }}
                                    whileTap={{ scale: 0.97 }}
                                    transition={SPRING_TACTILE}
                                    onClick={() => setCustomEditorMode(true)}
                                    className={`px-3 py-2 rounded-xl text-left transition ${
                                        customEditorMode
                                            ? 'cima-active-pill text-white'
                                            : 'glass-pill text-zinc-300 hover:text-white'
                                    }`}
                                >
                                    <p className="text-xs font-medium truncate">
                                        {t.settings.customEditorOption}
                                    </p>
                                    <p className="text-[10px] font-mono text-zinc-400 truncate">
                                        CLI / .exe
                                    </p>
                                </motion.button>
                            </div>

                            {customEditorMode && (
                                <div className="flex items-center gap-2 pt-1">
                                    <input
                                        value={customEditorInput}
                                        onChange={(e) => setCustomEditorInput(e.target.value)}
                                        placeholder={t.settings.customEditorPlaceholder}
                                        className="flex-1 px-3 py-1.5 rounded-xl glass-input text-xs font-mono"
                                    />
                                    <motion.button
                                        type="button"
                                        whileTap={{ scale: 0.97 }}
                                        onClick={() => persistIdeCommand(customEditorInput)}
                                        disabled={!customEditorInput.trim()}
                                        className="px-3.5 py-1.5 rounded-xl cima-btn-primary text-xs font-medium disabled:opacity-50"
                                    >
                                        {t.settings.saveEditor}
                                    </motion.button>
                                </div>
                            )}
                        </section>

                        {/* Sección 4: Agente de IA principal */}
                        <section className="p-4 rounded-2xl glass-inset space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <Sparkles className="w-4 h-4 cima-accent-icon" />
                                    <div>
                                        <h3 className="text-xs font-semibold text-zinc-100">
                                            {t.settings.aiAgentTitle}
                                        </h3>
                                        <p className="text-[11px] text-zinc-400">{t.settings.aiAgentDesc}</p>
                                    </div>
                                </div>
                                {agentSaved && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-medium">
                                        <Check className="w-3 h-3" />
                                        {t.settings.savedBadge}
                                    </span>
                                )}
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                {AI_AGENT_PRESETS.map((agent) => {
                                    const active =
                                        !customAgentMode && settings.defaultAiAgent === agent.id;
                                    return (
                                        <motion.button
                                            key={agent.id}
                                            type="button"
                                            whileHover={{ y: -2 }}
                                            whileTap={{ scale: 0.97 }}
                                            transition={SPRING_TACTILE}
                                            onClick={() => persistAiAgentPreset(agent.id)}
                                            className={`px-3 py-2 rounded-xl text-left transition ${
                                                active
                                                    ? 'cima-active-pill text-white'
                                                    : 'glass-pill text-zinc-300 hover:text-white'
                                            }`}
                                        >
                                            <p className="text-xs font-medium truncate">{agent.label}</p>
                                            <p className="text-[10px] font-mono text-zinc-400 truncate">
                                                {agent.domain}
                                            </p>
                                        </motion.button>
                                    );
                                })}

                                <motion.button
                                    type="button"
                                    whileHover={{ y: -2 }}
                                    whileTap={{ scale: 0.97 }}
                                    transition={SPRING_TACTILE}
                                    onClick={() => setCustomAgentMode(true)}
                                    className={`px-3 py-2 rounded-xl text-left transition ${
                                        customAgentMode
                                            ? 'cima-active-pill text-white'
                                            : 'glass-pill text-zinc-300 hover:text-white'
                                    }`}
                                >
                                    <p className="text-xs font-medium truncate">
                                        {t.settings.customAgentOption}
                                    </p>
                                    <p className="text-[10px] font-mono text-zinc-400 truncate">
                                        {customAgentName.trim() || 'URL'}
                                    </p>
                                </motion.button>
                            </div>

                            {customAgentMode && (
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                                    <input
                                        value={customAgentName}
                                        onChange={(e) => setCustomAgentName(e.target.value)}
                                        placeholder={t.settings.customAgentNamePlaceholder}
                                        className="sm:col-span-4 px-3 py-1.5 rounded-xl glass-input text-xs"
                                    />
                                    <input
                                        value={customAgentUrl}
                                        onChange={(e) => setCustomAgentUrl(e.target.value)}
                                        placeholder={t.settings.customAgentUrlPlaceholder}
                                        className="sm:col-span-6 px-3 py-1.5 rounded-xl glass-input text-xs font-mono"
                                    />
                                    <motion.button
                                        type="button"
                                        whileTap={{ scale: 0.97 }}
                                        onClick={persistCustomAiAgent}
                                        disabled={!customAgentUrl.trim()}
                                        className="sm:col-span-2 px-3 py-1.5 rounded-xl cima-btn-primary text-xs font-medium disabled:opacity-50"
                                    >
                                        {t.settings.saveAgent}
                                    </motion.button>
                                </div>
                            )}
                        </section>

                        {/* Sección 5: Ícono y Branding */}
                        <section className="p-4 rounded-2xl glass-inset space-y-3">
                            <div className="flex items-center gap-2">
                                <ImagePlus className="w-4 h-4 cima-accent-icon" />
                                <div>
                                    <h3 className="text-xs font-semibold text-zinc-100">
                                        {t.settings.brandingTitle}
                                    </h3>
                                    <p className="text-[11px] text-zinc-400">{t.settings.brandingDesc}</p>
                                </div>
                            </div>

                            <div className="flex items-center justify-between gap-3 flex-wrap">
                                <div className="flex items-center gap-3">
                                    <div
                                        className="h-12 w-12 rounded-2xl overflow-hidden shrink-0"
                                        style={{
                                            border: '1px solid rgba(var(--cima-accent-rgb), 0.45)',
                                            boxShadow: '0 0 18px rgba(var(--cima-accent-rgb), 0.25)',
                                        }}
                                    >
                                        <img
                                            src={logoUrl}
                                            alt="CIMA Icon"
                                            className="h-full w-full object-cover"
                                        />
                                    </div>
                                    <div>
                                        <p className="text-xs font-medium text-zinc-200">
                                            {t.settings.currentIcon}
                                        </p>
                                        <span className="inline-block mt-1 text-[10px] font-mono px-2 py-0.5 rounded-full cima-accent-badge">
                                            {hasCustomIcon ? t.settings.customBadge : t.settings.defaultBadge}
                                        </span>
                                    </div>
                                </div>

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".png,.jpg,.jpeg,.webp,.ico,image/png,image/jpeg,image/webp,image/x-icon"
                                    onChange={handleIconFileChange}
                                    className="hidden"
                                />
                                <motion.button
                                    type="button"
                                    whileTap={{ scale: 0.96 }}
                                    disabled={uploadingIcon}
                                    onClick={() => fileInputRef.current?.click()}
                                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-pill text-xs font-medium text-zinc-100 hover:text-white disabled:opacity-50"
                                >
                                    <ImagePlus className="w-3.5 h-3.5 cima-accent-icon" />
                                    {uploadingIcon ? t.settings.uploading : t.settings.uploadIcon}
                                </motion.button>
                            </div>

                            {iconError && (
                                <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2">
                                    {iconError}
                                </p>
                            )}
                        </section>

                        {/* Pie: Restablecer + Cerrar */}
                        <div className="flex items-center justify-between gap-3 pt-1 flex-wrap">
                            <motion.button
                                type="button"
                                whileTap={{ scale: 0.97 }}
                                disabled={resetting}
                                onClick={handleResetClick}
                                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-pill text-xs text-zinc-300 hover:text-white disabled:opacity-50"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                                {resetting ? t.settings.resetting : t.settings.resetDefaults}
                            </motion.button>

                            <motion.button
                                type="button"
                                whileTap={{ scale: 0.97 }}
                                onClick={onClose}
                                className="px-4 py-2 rounded-xl cima-btn-primary text-xs font-medium"
                            >
                                {t.settings.close}
                            </motion.button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
