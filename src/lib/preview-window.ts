import { invoke, isTauri } from '@tauri-apps/api/core'
import { WebviewWindow } from '@tauri-apps/api/webviewWindow'
import type { WindowConfig } from '@/lib/app-config'
import { resolvePackIconPath } from '@/lib/pack-api'

const PREVIEW_LABEL = 'preview'

export type PreviewWindowOptions = {
    title: string
    url: string
    width: number
    height: number
    icon?: string
    /** App / project id — local icon cache overwrites `icon_{id}.*`. */
    appId?: string
    userAgent?: string
    /** Document-start script; empty skips injection. */
    injectJs?: string
    /** When true, preview injects and starts vConsole. */
    devtools?: boolean
    /** When true, preview injects a context-menu block. */
    disableContextMenu?: boolean
    /** When true, preview prompts for HTTP Basic / Digest credentials. */
    basicAuth?: boolean
    /** When true, Windows preview passes `--disable-web-security`. */
    allowCors?: boolean
    /** When true, preview pages may call PacBao Tauri APIs. */
    tauriApi?: boolean
    /** When true, preview minimize hides to tray; tray click restores. */
    tray?: boolean
    /** When true, preview pages may call Notification.requestPermission / new Notification. */
    notificationApi?: boolean
    /** When true, preview downloads save to the OS Downloads folder. */
    fileDownload?: boolean
    /** When true, preview shows an in-page download toast. */
    downloadToast?: boolean
    /** When true, preview shows a system notice after download. */
    downloadNotify?: boolean
    /** Matching full URLs open in the system browser. Empty keeps links in-window. */
    externalOpenRegex?: string
    /** Packed window options applied before the preview is created. */
    window?: WindowConfig
    /** Fired when this preview window is destroyed. */
    onClosed?: () => void
}

function isHttpUrl(value: string) {
    try {
        const parsed = new URL(value)
        return parsed.protocol === 'http:' || parsed.protocol === 'https:'
    } catch {
        return false
    }
}

/**
 * Open (or recreate) a preview WebviewWindow that loads the configured site.
 * Creation goes through Rust so `injectJs` can run at document start.
 * userAgent is only applied when non-empty; icon is applied after create.
 */
export async function openPreviewWindow(
    options: PreviewWindowOptions,
): Promise<void> {
    if (!isTauri()) return

    const url = options.url.trim()
    if (!url || !isHttpUrl(url)) {
        throw new Error('invalid preview url')
    }

    const title = options.title.trim() || 'Preview'
    const width =
        Number.isFinite(options.width) && options.width > 0
            ? Math.round(options.width)
            : 1200
    const height =
        Number.isFinite(options.height) && options.height > 0
            ? Math.round(options.height)
            : 800
    const userAgent = options.userAgent?.trim() || null
    const injectJs = options.injectJs ?? ''
    const devtools = options.devtools === true
    const disableContextMenu = options.disableContextMenu === true
    const basicAuth = options.basicAuth === true
    const allowCors = options.allowCors === true
    const tauriApi = options.tauriApi === true
    const tray = options.tray === true
    const notificationApi = options.notificationApi === true
    const fileDownload = options.fileDownload === true
    const downloadToast = options.downloadToast === true
    const downloadNotify = options.downloadNotify === true
    const externalOpenRegex = options.externalOpenRegex?.trim() ?? ''

    const iconPath = options.icon?.trim()
        ? await resolvePackIconPath(options.icon, options.appId).catch(
              () => null,
          )
        : null

    await invoke('open_preview_window', {
        url,
        title,
        width,
        height,
        userAgent,
        injectJs,
        devtools,
        disableContextMenu,
        basicAuth,
        allowCors,
        tauriApi,
        tray,
        notificationApi,
        fileDownload,
        downloadToast,
        downloadNotify,
        externalOpenRegex,
        window: options.window ?? null,
    })

    const preview = await WebviewWindow.getByLabel(PREVIEW_LABEL)
    if (!preview) {
        throw new Error('failed to create preview window')
    }

    if (iconPath) {
        try {
            await preview.setIcon(iconPath)
        } catch (err) {
            // Window is usable even if icon fails.
            console.warn('preview setIcon failed', err)
        }
    }

    if (options.onClosed) {
        const onClosed = options.onClosed
        void preview.once('tauri://destroyed', () => {
            onClosed()
        })
    }
}
