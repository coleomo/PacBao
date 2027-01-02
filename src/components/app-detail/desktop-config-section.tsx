'use client'

import {
    formCheckboxClass,
    formErrorClass,
    formInputClass,
    formLabelClass,
} from '@/components/app-detail/form-field-styles'
import { FormSingleSelect } from '@/components/app-detail/form-single-select'
import { normalizeZoomFactor, type WindowConfig } from '@/lib/app-config'

export const DESKTOP_FEATURE_KEYS = [
    'keepWindow',
    'singleton',
    'disableContextMenu',
    'allowCors',
    'bootAutoStart',
    'tauriApi',
    'tray',
    'downloadToast',
    'downloadNotify',
] as const

export type DesktopFeatureKey = (typeof DESKTOP_FEATURE_KEYS)[number]

/** Window option keys; default checked state matches shared `window` defaults. */
export const DESKTOP_WINDOW_OPTION_KEYS = [
    'dragDropEnabled',
    'center',
    'closable',
    'resizable',
    'fullscreen',
    'focus',
    'focusable',
    'transparent',
    'maximized',
    'visible',
    'decorations',
    'alwaysOnTop',
    'alwaysOnBottom',
    'contentProtected',
    'skipTaskbar',
    'shadow',
    'maximizable',
    'minimizable',
    'acceptFirstMouse',
    'hiddenTitle',
    'zoomHotkeysEnabled',
    'javascriptDisabled',
    'incognito',
    'preventOverflow',
    'browserAcceleratorKeys',
    'allowLinkPreview',
] as const

export type DesktopWindowOptionKey =
    (typeof DESKTOP_WINDOW_OPTION_KEYS)[number]

export type DesktopConfigLabels = {
    featuresTitle: string
    windowOptionsTitle: string
    features: Record<DesktopFeatureKey, string>
    windowOptions: Record<DesktopWindowOptionKey, string>
    additionalBrowserArgsLabel: string
    additionalBrowserArgsPlaceholder: string
    externalOpenRegexLabel: string
    externalOpenRegexPlaceholder: string
    externalOpenRegexHint: string
    minWidth: string
    minHeight: string
    maxWidth: string
    maxHeight: string
    posX: string
    posY: string
    zoomPercent: string
    theme: string
    themeSystem: string
    themeLight: string
    themeDark: string
    titleBarStyle: string
    titleBarVisible: string
    titleBarTransparent: string
    titleBarOverlay: string
    backgroundColor: string
    backgroundColorPlaceholder: string
    backgroundThrottling: string
}

type DesktopConfigSectionProps = {
    labels: DesktopConfigLabels
    additionalBrowserArgs: string
    onAdditionalBrowserArgsChange: (value: string) => void
    externalOpenRegex: string
    onExternalOpenRegexChange: (value: string) => void
    externalOpenRegexError?: string
    keepWindow: boolean
    singleton: boolean
    disableContextMenu: boolean
    allowCors: boolean
    bootAutoStart: boolean
    tauriApi: boolean
    tray: boolean
    downloadToast: boolean
    downloadNotify: boolean
    onKeepWindowChange: (next: boolean) => void
    onSingletonChange: (next: boolean) => void
    onDisableContextMenuChange: (next: boolean) => void
    onAllowCorsChange: (next: boolean) => void
    onBootAutoStartChange: (next: boolean) => void
    onTauriApiChange: (next: boolean) => void
    onTrayChange: (next: boolean) => void
    onDownloadToastChange: (next: boolean) => void
    onDownloadNotifyChange: (next: boolean) => void
    windowConfig: WindowConfig
    onWindowConfigChange: (patch: Partial<WindowConfig>) => void
    /** When true, unimplemented inputs such as Additional Browser Args cannot be changed. */
    disabled?: boolean
    disabledTitle?: string
}

const cardClass =
    'rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 dark:border-zinc-700 dark:bg-zinc-900'

const cardTitleClass =
    'text-base font-semibold tracking-tight text-zinc-900 dark:text-white'

function CheckboxRow({
    id,
    label,
    checked,
    onChange,
}: {
    id: string
    label: string
    checked: boolean
    onChange: (next: boolean) => void
}) {
    return (
        <label
            htmlFor={id}
            className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
        >
            <input
                id={id}
                type="checkbox"
                className={formCheckboxClass}
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
            />
            <span className="min-w-0 text-sm text-zinc-800 dark:text-zinc-200">
                {label}
            </span>
        </label>
    )
}

function NumberField({
    id,
    label,
    value,
    onChange,
}: {
    id: string
    label: string
    value: number | null
    onChange: (next: number | null) => void
}) {
    return (
        <div className="flex flex-col gap-2">
            <label htmlFor={id} className={formLabelClass}>
                {label}
            </label>
            <input
                id={id}
                type="number"
                className={formInputClass}
                value={value ?? ''}
                onChange={(e) => {
                    const raw = e.target.value.trim()
                    if (!raw) {
                        onChange(null)
                        return
                    }
                    const n = Number(raw)
                    onChange(Number.isFinite(n) ? n : null)
                }}
            />
        </div>
    )
}

function ZoomPercentSlider({
    label,
    zoomFactor,
    onChange,
}: {
    label: string
    zoomFactor: number
    onChange: (next: number) => void
}) {
    const percent = Math.min(300, Math.max(25, Math.round(zoomFactor * 100)))
    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
                <label htmlFor="desktop-window-zoom" className={formLabelClass}>
                    {label}
                </label>
                <span className="text-sm tabular-nums text-zinc-600 dark:text-zinc-300">
                    {percent}%
                </span>
            </div>
            <input
                id="desktop-window-zoom"
                type="range"
                min={25}
                max={300}
                step={1}
                value={percent}
                aria-valuemin={25}
                aria-valuemax={300}
                aria-valuenow={percent}
                className="form-slider h-12 w-full cursor-pointer"
                onChange={(e) =>
                    onChange(normalizeZoomFactor(Number(e.target.value) / 100, zoomFactor))
                }
            />
        </div>
    )
}

function windowOptionChecked(
    windowConfig: WindowConfig,
    key: DesktopWindowOptionKey,
): boolean {
    return Boolean(windowConfig[key])
}

/** Desktop config UI: live feature switches and Tauri window options. */
export function DesktopConfigSection({
    labels,
    additionalBrowserArgs,
    onAdditionalBrowserArgsChange,
    externalOpenRegex,
    onExternalOpenRegexChange,
    externalOpenRegexError,
    keepWindow,
    singleton,
    disableContextMenu,
    allowCors,
    bootAutoStart,
    tauriApi,
    tray,
    downloadToast,
    downloadNotify,
    onKeepWindowChange,
    onSingletonChange,
    onDisableContextMenuChange,
    onAllowCorsChange,
    onBootAutoStartChange,
    onTauriApiChange,
    onTrayChange,
    onDownloadToastChange,
    onDownloadNotifyChange,
    windowConfig,
    onWindowConfigChange,
    disabled = false,
    disabledTitle,
}: DesktopConfigSectionProps) {
    function featureChecked(key: DesktopFeatureKey): boolean {
        if (key === 'keepWindow') return keepWindow
        if (key === 'singleton') return singleton
        if (key === 'disableContextMenu') return disableContextMenu
        if (key === 'allowCors') return allowCors
        if (key === 'bootAutoStart') return bootAutoStart
        if (key === 'tauriApi') return tauriApi
        if (key === 'tray') return tray
        if (key === 'downloadToast') return downloadToast === true
        return downloadNotify === true
    }

    function setFeature(key: DesktopFeatureKey, next: boolean) {
        if (key === 'keepWindow') {
            onKeepWindowChange(next)
            return
        }
        if (key === 'singleton') {
            onSingletonChange(next)
            return
        }
        if (key === 'disableContextMenu') {
            onDisableContextMenuChange(next)
            return
        }
        if (key === 'allowCors') {
            onAllowCorsChange(next)
            return
        }
        if (key === 'bootAutoStart') {
            onBootAutoStartChange(next)
            return
        }
        if (key === 'tauriApi') {
            onTauriApiChange(next)
            return
        }
        if (key === 'tray') {
            onTrayChange(next)
            return
        }
        if (key === 'downloadToast') {
            onDownloadToastChange(next)
            return
        }
        onDownloadNotifyChange(next)
    }

    const themeValue =
        windowConfig.theme === 'light' || windowConfig.theme === 'dark'
            ? windowConfig.theme
            : 'system'
    const titleBarValue =
        windowConfig.titleBarStyle === 'Transparent' ||
        windowConfig.titleBarStyle === 'Overlay'
            ? windowConfig.titleBarStyle
            : 'Visible'

    return (
        <div className="flex w-full flex-col gap-5">
            <section
                className={cardClass}
                aria-labelledby="desktop-features-title"
            >
                <h3 id="desktop-features-title" className={cardTitleClass}>
                    {labels.featuresTitle}
                </h3>
                <div className="mt-4 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {DESKTOP_FEATURE_KEYS.map((key) => (
                        <CheckboxRow
                            key={key}
                            id={`desktop-feature-${key}`}
                            label={labels.features[key]}
                            checked={featureChecked(key)}
                            onChange={(next) => setFeature(key, next)}
                        />
                    ))}
                </div>
            </section>

            <section
                className={cardClass}
                aria-labelledby="desktop-window-options-title"
            >
                <h3
                    id="desktop-window-options-title"
                    className={cardTitleClass}
                >
                    {labels.windowOptionsTitle}
                </h3>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <NumberField
                        id="desktop-window-min-width"
                        label={labels.minWidth}
                        value={windowConfig.minWidth}
                        onChange={(minWidth) =>
                            onWindowConfigChange({
                                minWidth: minWidth ?? windowConfig.minWidth,
                            })
                        }
                    />
                    <NumberField
                        id="desktop-window-min-height"
                        label={labels.minHeight}
                        value={windowConfig.minHeight}
                        onChange={(minHeight) =>
                            onWindowConfigChange({
                                minHeight: minHeight ?? windowConfig.minHeight,
                            })
                        }
                    />
                    <NumberField
                        id="desktop-window-max-width"
                        label={labels.maxWidth}
                        value={windowConfig.maxWidth}
                        onChange={(maxWidth) =>
                            onWindowConfigChange({
                                maxWidth: maxWidth ?? windowConfig.maxWidth,
                            })
                        }
                    />
                    <NumberField
                        id="desktop-window-max-height"
                        label={labels.maxHeight}
                        value={windowConfig.maxHeight}
                        onChange={(maxHeight) =>
                            onWindowConfigChange({
                                maxHeight: maxHeight ?? windowConfig.maxHeight,
                            })
                        }
                    />
                    <NumberField
                        id="desktop-window-x"
                        label={labels.posX}
                        value={windowConfig.x}
                        onChange={(x) => onWindowConfigChange({ x })}
                    />
                    <NumberField
                        id="desktop-window-y"
                        label={labels.posY}
                        value={windowConfig.y}
                        onChange={(y) => onWindowConfigChange({ y })}
                    />
                    <div className="flex flex-col gap-2">
                        <label
                            htmlFor="desktop-window-theme"
                            className={formLabelClass}
                        >
                            {labels.theme}
                        </label>
                        <FormSingleSelect
                            aria-label={labels.theme}
                            value={themeValue}
                            options={[
                                { value: 'system', label: labels.themeSystem },
                                { value: 'light', label: labels.themeLight },
                                { value: 'dark', label: labels.themeDark },
                            ]}
                            onChange={(theme) =>
                                onWindowConfigChange({
                                    theme: theme === 'system' ? null : theme,
                                })
                            }
                        />
                    </div>
                    <div className="flex flex-col gap-2">
                        <label
                            htmlFor="desktop-window-title-bar"
                            className={formLabelClass}
                        >
                            {labels.titleBarStyle}
                        </label>
                        <FormSingleSelect
                            aria-label={labels.titleBarStyle}
                            value={titleBarValue}
                            options={[
                                {
                                    value: 'Visible',
                                    label: labels.titleBarVisible,
                                },
                                {
                                    value: 'Transparent',
                                    label: labels.titleBarTransparent,
                                },
                                {
                                    value: 'Overlay',
                                    label: labels.titleBarOverlay,
                                },
                            ]}
                            onChange={(titleBarStyle) =>
                                onWindowConfigChange({ titleBarStyle })
                            }
                        />
                    </div>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-2">
                        <label
                            htmlFor="desktop-window-background"
                            className={formLabelClass}
                        >
                            {labels.backgroundColor}
                        </label>
                        <input
                            id="desktop-window-background"
                            type="text"
                            className={formInputClass}
                            value={windowConfig.backgroundColor ?? ''}
                            placeholder={labels.backgroundColorPlaceholder}
                            autoComplete="off"
                            spellCheck={false}
                            onChange={(e) =>
                                onWindowConfigChange({
                                    backgroundColor:
                                        e.target.value.trim() || null,
                                })
                            }
                        />
                    </div>
                    <ZoomPercentSlider
                        label={labels.zoomPercent}
                        zoomFactor={windowConfig.zoomFactor}
                        onChange={(zoomFactor) =>
                            onWindowConfigChange({ zoomFactor })
                        }
                    />
                </div>
                <div className="mt-4 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {DESKTOP_WINDOW_OPTION_KEYS.map((key) => (
                        <CheckboxRow
                            key={key}
                            id={`desktop-window-${key}`}
                            label={labels.windowOptions[key]}
                            checked={windowOptionChecked(windowConfig, key)}
                            onChange={(next) =>
                                onWindowConfigChange({ [key]: next })
                            }
                        />
                    ))}
                    <CheckboxRow
                        id="desktop-window-backgroundThrottling"
                        label={labels.backgroundThrottling}
                        checked={windowConfig.backgroundThrottling === true}
                        onChange={(next) =>
                            onWindowConfigChange({
                                backgroundThrottling: next ? true : null,
                            })
                        }
                    />
                </div>
            </section>

            <section className={cardClass}>
                <div className="flex flex-col gap-2">
                    <label
                        htmlFor="external-open-regex"
                        className={formLabelClass}
                    >
                        {labels.externalOpenRegexLabel}
                    </label>
                    <input
                        id="external-open-regex"
                        type="text"
                        value={externalOpenRegex}
                        onChange={(e) =>
                            onExternalOpenRegexChange(e.target.value)
                        }
                        className={formInputClass}
                        placeholder={labels.externalOpenRegexPlaceholder}
                        autoComplete="off"
                        spellCheck={false}
                    />
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                        {labels.externalOpenRegexHint}
                    </p>
                    {externalOpenRegexError ? (
                        <p className={formErrorClass} role="alert">
                            {externalOpenRegexError}
                        </p>
                    ) : null}
                </div>
            </section>

            <section className={cardClass}>
                <div className="flex flex-col gap-2">
                    <label
                        htmlFor="additional-browser-args"
                        className={`${formLabelClass}${disabled ? ' opacity-60' : ''}`}
                    >
                        {labels.additionalBrowserArgsLabel}
                    </label>
                    <input
                        id="additional-browser-args"
                        type="text"
                        value={additionalBrowserArgs}
                        onChange={(e) =>
                            onAdditionalBrowserArgsChange(e.target.value)
                        }
                        className={formInputClass}
                        placeholder={labels.additionalBrowserArgsPlaceholder}
                        autoComplete="off"
                        spellCheck={false}
                        disabled={disabled}
                        title={disabled ? disabledTitle : undefined}
                    />
                </div>
            </section>
        </div>
    )
}
