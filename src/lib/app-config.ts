/**
 * Shared app config — mirrors `shared/config/app-config.json`.
 * Desktop and mobile persist the same shape. No legacy / old-schema compat.
 *
 * Sync rules (root is source of truth):
 * - `userAgent` / `proxyUrl` → `window.userAgent` / `window.proxyUrl`
 * - `debug` → `mobile.debug` (publish debug switch)
 * - `devtools` is the development debug switch (root only; does not rewrite `window.devtools`)
 */
import defaultConfigJson from '@/assets/app-config.json'

export type DesktopIconTransform = {
    scale: number
    x: number
    y: number
}

/** Tauri window options — do not invent fields; keep aligned with shared template. */
export type WindowConfig = {
    label: string
    title: string
    url: string
    userAgent: string
    width: number
    height: number
    theme: string | null
    resizable: boolean
    fullscreen: boolean
    maximized: boolean
    minWidth: number
    minHeight: number
    maxWidth: number
    maxHeight: number
    decorations: boolean
    transparent: boolean
    titleBarStyle: string
    visible: boolean
    focus: boolean
    closable: boolean
    minimizable: boolean
    maximizable: boolean
    alwaysOnTop: boolean
    alwaysOnBottom: boolean
    center: boolean
    shadow: boolean
    skipTaskbar: boolean
    tabbingIdentifier: string | null
    parent: string | null
    dragDropEnabled: boolean
    browserExtensionsEnabled: boolean
    /** Tauri window option (independent of root `devtools`). */
    devtools: boolean
    contentProtected: boolean
    hiddenTitle: boolean
    incognito: boolean
    /** Synced from root `proxyUrl` (empty root → null). */
    proxyUrl: string | null
    useHttpsScheme: boolean
    zoomHotkeysEnabled: boolean
    /** Page zoom. `1` is 100%. Packed scale is the baseline; hotkey zoom is remembered when zoom hotkeys are on. */
    zoomFactor: number
    acceptFirstMouse: boolean
    create: boolean
    backgroundColor: string | null
    backgroundThrottling: boolean | null
    javascriptDisabled: boolean
    /** Window origin; null lets the OS place the window. Ignored when `center` is true. */
    x: number | null
    y: number | null
    focusable: boolean
    preventOverflow: boolean
    /** Browser keys. Windows WebView2 handles them natively; macOS Cmd+R reloads the page. */
    browserAcceleratorKeys: boolean
    /** macOS only. */
    allowLinkPreview: boolean
}

export type MobileConfig = {
    /** Synced from root `debug`. */
    debug: boolean
    network: boolean
    download: boolean
    location: boolean
    gallery: boolean
    noCache: boolean
    camera: boolean
    backgroundPlayback: boolean
    videoFullscreen: boolean
    preventScreenshot: boolean
    bluetooth: boolean
    openExternalApps: boolean
    notifications: boolean
    vibrate: boolean
    clipboard: boolean
    phone: boolean
    microphone: boolean
    keepScreenOn: boolean
    bootAutoStart: boolean
    swipeBack: boolean
    scanQr: boolean
    allowCast: boolean
    gyroscope: boolean
    headsetControl: boolean
    installApps: boolean
    allowZoom: boolean
    safeArea: string
    orientation: string
    themePrimaryColor: string
    themeAccentColor: string
    themeTextPrimary: string
    themeTextSecondary: string
    themeWindowBackground: string
}

export type WebclipConfig = {
    webClipFullScreen: boolean
    webClipRemovable: boolean
    webClipOrganization: string
    webClipDescription: string
    /** ISO-8601; empty omits `PayloadExpirationDate` (never expires). */
    webClipExpirationDate: string
    /** Seconds until auto-removal; `0` omits `DurationUntilRemoval`. */
    webClipDurationUntilRemoval: number
    /** Empty omits `ConsentText`. */
    webClipConsentText: string
    /** `User` | `System`; empty omits `PayloadScope`. */
    webClipPayloadScope: string
    /** ISO-8601; empty omits `RemovalDate` (no scheduled removal). */
    webClipRemovalDate: string
}

export const WEBCLIP_PAYLOAD_SCOPES = ['', 'User', 'System'] as const

export type WebclipPayloadScope = (typeof WEBCLIP_PAYLOAD_SCOPES)[number]

export type DesktopConfig = {
    tauriApi: boolean
    keepWindow: boolean
    singleton: boolean
    disableContextMenu: boolean
    /** 「Basic Auth」. Prompt for HTTP Basic / Digest credentials when true. */
    basicAuth: boolean
    allowCors: boolean
    /** 「系统托盘」. Minimize hides to tray; tray click restores the window. */
    tray: boolean
    /** 「消息通知」. Page JS may call the standard Notification API. */
    notificationApi: boolean
    /** 「文件下载」. Page downloads save to the OS Downloads folder. */
    fileDownload: boolean
    /** 「下载提示」. In-page toast when a download starts, finishes, or fails. */
    downloadToast: boolean
    /** 「下载通知」. System notice when a download finishes or fails. */
    downloadNotify: boolean
    windowMode: string
    /** Persist-only; no dedicated UI. */
    author: string
    /** Persist-only desktop description; distinct from root `description`. */
    description: string
    additionalBrowserArgs: string
    /** 「外部打开正则」. Matching full URLs open in the system browser. Empty keeps links in-window. */
    externalOpenRegex: string
    iconTransform: DesktopIconTransform
}

export type LaunchConfig = {
    splashEnabled: boolean
    splashImage: string
    startupAuthMode: string
    authTheme: string
    passwordStyle: string
    authTitle: string
    passwordPlaceholder: string
    defaultPassword: string
    authButtonText: string
    authHint: string
    authErrorHint: string
    appThemeMode: string
    splashDurationMs: number
    splashClickUrl: string
}

/** Per-platform download links; keys match shared `downloadUrl`. */
export type DownloadUrlConfig = {
    'windows-x64': string
    'windows-arm': string
    'macos-x64': string
    'macos-arm': string
    'linux-x64': string
    'linux-arm': string
    android: string
    'ios-ipa': string
    'ios-webclip': string
    'electron-windows-x64': string
    'electron-windows-arm': string
    'electron-macos-x64': string
    'electron-macos-arm': string
    'electron-linux-x64': string
    'electron-linux-arm': string
}

export const DOWNLOAD_URL_KEYS = [
    'windows-x64',
    'windows-arm',
    'macos-x64',
    'macos-arm',
    'linux-x64',
    'linux-arm',
    'android',
    'ios-ipa',
    'ios-webclip',
    'electron-windows-x64',
    'electron-windows-arm',
    'electron-macos-x64',
    'electron-macos-arm',
    'electron-linux-x64',
    'electron-linux-arm',
] as const satisfies ReadonlyArray<keyof DownloadUrlConfig>

/** Full app document shared across packagers. */
export type AppConfig = {
    id: string
    name: string
    showName: string
    appId: string
    /** `"url"` | `"html"`; html uses `htmlDir` and packs Android / iOS / Windows / macOS. */
    sourceType: string
    url: string
    /** Local static site folder; empty means URL mode. */
    htmlDir: string
    /** Relative entry html under `htmlDir`, e.g. `login.html`. Empty means `index.html`. */
    htmlEntry: string
    version: string
    description: string
    icon: string
    roundIcon: boolean
    iconSource: string
    iconRadius: number
    injectJs: string
    userAgent: string
    proxyUrl: string
    /** Development debug switch (packager UI; not synced onto `window.devtools`). */
    devtools: boolean
    /** Publish debug switch — synced to `mobile.debug`. */
    debug: boolean
    createdAt: number
    updatedAt: number
    mobile: MobileConfig
    webclip: WebclipConfig
    window: WindowConfig
    desktop: DesktopConfig
    launch: LaunchConfig
    downloadUrl: DownloadUrlConfig
}

export const APP_CONFIG_DEFAULTS: AppConfig =
    defaultConfigJson as unknown as AppConfig

function optString(value: unknown, fallback = ''): string {
    if (value == null) return fallback
    return String(value)
}

function optBool(value: unknown, fallback: boolean): boolean {
    if (value == null) return fallback
    return Boolean(value)
}

function optNumber(value: unknown, fallback: number): number {
    const n = Number(value)
    return Number.isFinite(n) ? n : fallback
}

function optNullableString(value: unknown): string | null {
    if (value == null) return null
    return String(value)
}

function optNullableBool(value: unknown): boolean | null {
    if (value == null) return null
    return Boolean(value)
}

/** Page zoom scale. Non-numeric values fall back; finite values clamp to 25%–300%. */
export function normalizeZoomFactor(value: unknown, fallback = 1): number {
    const n = Number(value)
    if (!Number.isFinite(n)) return fallback
    return Math.round(Math.min(3, Math.max(0.25, n)) * 100) / 100
}

function optNullableNumber(value: unknown): number | null {
    if (value == null || value === '') return null
    const n = Number(value)
    return Number.isFinite(n) ? n : null
}

export function createDefaultDesktopIconTransform(): DesktopIconTransform {
    return { ...APP_CONFIG_DEFAULTS.desktop.iconTransform }
}

export function createDefaultMobileConfig(
    overrides: Partial<MobileConfig> = {},
): MobileConfig {
    return { ...APP_CONFIG_DEFAULTS.mobile, ...overrides }
}

export function normalizeWebclipPayloadScope(
    raw: unknown,
): WebclipPayloadScope {
    const value = optString(raw).trim()
    return value === 'User' || value === 'System' ? value : ''
}

/** Non-positive / invalid duration means omit auto-removal. */
export function normalizeWebclipDurationUntilRemoval(raw: unknown): number {
    const n = Number(raw)
    if (!Number.isFinite(n) || n <= 0) return 0
    return n
}

export function createDefaultWebclipConfig(
    overrides: Partial<WebclipConfig> = {},
): WebclipConfig {
    const base = APP_CONFIG_DEFAULTS.webclip
    return {
        webClipFullScreen: optBool(
            overrides.webClipFullScreen,
            base.webClipFullScreen,
        ),
        webClipRemovable: optBool(
            overrides.webClipRemovable,
            base.webClipRemovable,
        ),
        webClipOrganization: optString(
            overrides.webClipOrganization,
            base.webClipOrganization,
        ),
        webClipDescription: optString(
            overrides.webClipDescription,
            base.webClipDescription,
        ),
        webClipExpirationDate: optString(
            overrides.webClipExpirationDate,
            base.webClipExpirationDate,
        ).trim(),
        webClipDurationUntilRemoval: normalizeWebclipDurationUntilRemoval(
            overrides.webClipDurationUntilRemoval ??
                base.webClipDurationUntilRemoval,
        ),
        webClipConsentText: optString(
            overrides.webClipConsentText,
            base.webClipConsentText,
        ),
        webClipPayloadScope: normalizeWebclipPayloadScope(
            overrides.webClipPayloadScope ?? base.webClipPayloadScope,
        ),
        webClipRemovalDate: optString(
            overrides.webClipRemovalDate,
            base.webClipRemovalDate,
        ).trim(),
    }
}

export function createDefaultWindowConfig(
    overrides: Partial<WindowConfig> = {},
): WindowConfig {
    return { ...APP_CONFIG_DEFAULTS.window, ...overrides }
}

export function createDefaultDesktopConfig(
    overrides: Partial<DesktopConfig> = {},
): DesktopConfig {
    const base = APP_CONFIG_DEFAULTS.desktop
    return {
        ...base,
        ...overrides,
        basicAuth: optBool(overrides.basicAuth, base.basicAuth),
        notificationApi: optBool(overrides.notificationApi, base.notificationApi),
        fileDownload: optBool(overrides.fileDownload, base.fileDownload),
        downloadToast: optBool(overrides.downloadToast, base.downloadToast),
        downloadNotify: optBool(overrides.downloadNotify, base.downloadNotify),
        externalOpenRegex: optString(
            overrides.externalOpenRegex,
            base.externalOpenRegex,
        ),
        iconTransform: {
            ...base.iconTransform,
            ...(overrides.iconTransform ?? {}),
        },
    }
}

export function createDefaultLaunchConfig(
    overrides: Partial<LaunchConfig> = {},
): LaunchConfig {
    return { ...APP_CONFIG_DEFAULTS.launch, ...overrides }
}

export function createDefaultDownloadUrlConfig(
    overrides: Partial<DownloadUrlConfig> = {},
): DownloadUrlConfig {
    const base = APP_CONFIG_DEFAULTS.downloadUrl
    const next = { ...base }
    for (const key of DOWNLOAD_URL_KEYS) {
        if (key in overrides) {
            next[key] = optString(overrides[key], base[key])
        }
    }
    return next
}

/**
 * New local app. Identity (`id` / `name` / `appId`) matches Android
 * `AppProjectRepository.create` unless overridden.
 */
export function createDefaultAppConfig(
    showName: string,
    overrides: Partial<AppConfig> = {},
): AppConfig {
    const now = Date.now()
    const resolvedShowName = (overrides.showName ?? showName).trim()
    const identity = createAppIdentity()
    return normalizeAppConfig({
        ...APP_CONFIG_DEFAULTS,
        id: identity.id,
        name: identity.name,
        appId: identity.appId,
        createdAt: now,
        updatedAt: now,
        mobile: createDefaultMobileConfig(),
        webclip: createDefaultWebclipConfig(),
        window: createDefaultWindowConfig({
            label: 'preview',
            title: resolvedShowName,
        }),
        desktop: createDefaultDesktopConfig(),
        launch: createDefaultLaunchConfig(),
        downloadUrl: createDefaultDownloadUrlConfig(),
        ...overrides,
        showName: resolvedShowName,
    })
}

/** Fill defaults and apply root→nested sync. Current schema only. */
export function normalizeAppConfig(
    raw: Partial<AppConfig> | null | undefined,
): AppConfig {
    const d = APP_CONFIG_DEFAULTS
    const src = raw ?? {}
    const desktopIn = (src.desktop ?? {}) as Partial<DesktopConfig>
    const windowIn = (src.window ?? {}) as Partial<WindowConfig>

    const showName = optString(src.showName)
    const userAgent = optString(src.userAgent, d.userAgent)
    const proxyUrl = optString(src.proxyUrl, d.proxyUrl)
    const debug = optBool(src.debug, d.debug)
    const devtools = optBool(src.devtools, d.devtools)

    const window: WindowConfig = {
        ...d.window,
        ...windowIn,
        label: optString(windowIn.label, d.window.label) || 'preview',
        title: optString(windowIn.title) || showName,
        url: optString(windowIn.url, d.window.url),
        userAgent,
        width: optNumber(windowIn.width, d.window.width),
        height: optNumber(windowIn.height, d.window.height),
        theme:
            windowIn.theme === undefined
                ? d.window.theme
                : optNullableString(windowIn.theme),
        resizable: optBool(windowIn.resizable, d.window.resizable),
        fullscreen: optBool(windowIn.fullscreen, d.window.fullscreen),
        maximized: optBool(windowIn.maximized, d.window.maximized),
        minWidth: optNumber(windowIn.minWidth, d.window.minWidth),
        minHeight: optNumber(windowIn.minHeight, d.window.minHeight),
        maxWidth: optNumber(windowIn.maxWidth, d.window.maxWidth),
        maxHeight: optNumber(windowIn.maxHeight, d.window.maxHeight),
        decorations: optBool(windowIn.decorations, d.window.decorations),
        transparent: optBool(windowIn.transparent, d.window.transparent),
        titleBarStyle: optString(
            windowIn.titleBarStyle,
            d.window.titleBarStyle,
        ),
        visible: optBool(windowIn.visible, d.window.visible),
        focus: optBool(windowIn.focus, d.window.focus),
        closable: optBool(windowIn.closable, d.window.closable),
        minimizable: optBool(windowIn.minimizable, d.window.minimizable),
        maximizable: optBool(windowIn.maximizable, d.window.maximizable),
        alwaysOnTop: optBool(windowIn.alwaysOnTop, d.window.alwaysOnTop),
        alwaysOnBottom: optBool(
            windowIn.alwaysOnBottom,
            d.window.alwaysOnBottom,
        ),
        center: optBool(windowIn.center, d.window.center),
        shadow: optBool(windowIn.shadow, d.window.shadow),
        skipTaskbar: optBool(windowIn.skipTaskbar, d.window.skipTaskbar),
        tabbingIdentifier:
            windowIn.tabbingIdentifier === undefined
                ? d.window.tabbingIdentifier
                : optNullableString(windowIn.tabbingIdentifier),
        parent:
            windowIn.parent === undefined
                ? d.window.parent
                : optNullableString(windowIn.parent),
        dragDropEnabled: optBool(
            windowIn.dragDropEnabled,
            d.window.dragDropEnabled,
        ),
        browserExtensionsEnabled: optBool(
            windowIn.browserExtensionsEnabled,
            d.window.browserExtensionsEnabled,
        ),
        devtools: optBool(windowIn.devtools, d.window.devtools),
        contentProtected: optBool(
            windowIn.contentProtected,
            d.window.contentProtected,
        ),
        hiddenTitle: optBool(windowIn.hiddenTitle, d.window.hiddenTitle),
        incognito: optBool(windowIn.incognito, d.window.incognito),
        proxyUrl: proxyUrl.trim() ? proxyUrl : null,
        useHttpsScheme: optBool(
            windowIn.useHttpsScheme,
            d.window.useHttpsScheme,
        ),
        zoomHotkeysEnabled: optBool(
            windowIn.zoomHotkeysEnabled,
            d.window.zoomHotkeysEnabled,
        ),
        zoomFactor: normalizeZoomFactor(windowIn.zoomFactor, d.window.zoomFactor),
        acceptFirstMouse: optBool(
            windowIn.acceptFirstMouse,
            d.window.acceptFirstMouse,
        ),
        create: optBool(windowIn.create, d.window.create),
        backgroundColor:
            windowIn.backgroundColor === undefined
                ? d.window.backgroundColor
                : optNullableString(windowIn.backgroundColor),
        backgroundThrottling:
            windowIn.backgroundThrottling === undefined
                ? d.window.backgroundThrottling
                : optNullableBool(windowIn.backgroundThrottling),
        javascriptDisabled: optBool(
            windowIn.javascriptDisabled,
            d.window.javascriptDisabled,
        ),
        x:
            windowIn.x === undefined
                ? d.window.x
                : optNullableNumber(windowIn.x),
        y:
            windowIn.y === undefined
                ? d.window.y
                : optNullableNumber(windowIn.y),
        focusable: optBool(windowIn.focusable, d.window.focusable),
        preventOverflow: optBool(
            windowIn.preventOverflow,
            d.window.preventOverflow,
        ),
        browserAcceleratorKeys: optBool(
            windowIn.browserAcceleratorKeys,
            d.window.browserAcceleratorKeys,
        ),
        allowLinkPreview: optBool(
            windowIn.allowLinkPreview,
            d.window.allowLinkPreview,
        ),
    }

    return {
        id: optString(src.id),
        name: optString(src.name),
        showName,
        appId: optString(src.appId, d.appId),
        sourceType: optString(src.sourceType, d.sourceType) || 'url',
        url: optString(src.url),
        htmlDir: optString(src.htmlDir),
        htmlEntry: optString(src.htmlEntry),
        version: optString(src.version, d.version),
        description: optString(src.description),
        icon: optString(src.icon),
        roundIcon: optBool(src.roundIcon, d.roundIcon),
        iconSource: optString(src.iconSource, d.iconSource),
        iconRadius: optNumber(src.iconRadius, d.iconRadius),
        injectJs: optString(src.injectJs),
        userAgent,
        proxyUrl,
        devtools,
        debug,
        createdAt: optNumber(src.createdAt, Date.now()),
        updatedAt: optNumber(src.updatedAt, Date.now()),
        mobile: createDefaultMobileConfig({
            ...(src.mobile ?? {}),
            debug,
        }),
        webclip: createDefaultWebclipConfig(src.webclip ?? {}),
        window,
        desktop: createDefaultDesktopConfig(desktopIn),
        launch: createDefaultLaunchConfig({
            ...(src.launch ?? {}),
            splashDurationMs: normalizeSplashDurationMs(
                src.launch?.splashDurationMs ?? d.launch.splashDurationMs,
            ),
        }),
        downloadUrl: createDefaultDownloadUrlConfig(src.downloadUrl ?? {}),
    }
}

/** Matches Android packager / shell default splash duration. */
export const DEFAULT_SPLASH_DURATION_MS = 800

/** Empty regex is valid and keeps every link in the current window. */
export function isValidExternalOpenRegex(pattern: string): boolean {
    const trimmed = (pattern ?? '').trim()
    if (!trimmed) return true
    try {
        new RegExp(trimmed)
        return true
    } catch {
        return false
    }
}

/** Negative / non-numeric duration falls back to 800ms; 0 is allowed. */
export function normalizeSplashDurationMs(raw: unknown): number {
    const n = Number(raw)
    if (!Number.isFinite(n) || n < 0) return DEFAULT_SPLASH_DURATION_MS
    return Math.floor(n)
}

/** Cache / disk suffix so splash files never overwrite the app icon. */
export function splashCacheAppId(appId: string): string {
    return `${appId.trim()}_splash`
}

const DATE_INPUT_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function pad2(n: number): string {
    return String(n).padStart(2, '0')
}

/** `YYYY-MM-DD` → ISO-8601 UTC at local midnight; empty stays empty. */
export function dateInputToIso(localDate: string): string {
    const trimmed = localDate.trim()
    if (!trimmed) return ''
    // Date-only strings parse as UTC; pin midnight to the local calendar day.
    const date = DATE_INPUT_PATTERN.test(trimmed)
        ? new Date(`${trimmed}T00:00:00`)
        : new Date(trimmed)
    return Number.isNaN(date.getTime()) ? '' : date.toISOString()
}

/** ISO-8601 → `YYYY-MM-DD` in the current timezone; invalid stays empty. */
export function isoToDateInput(iso: string): string {
    const trimmed = iso.trim()
    if (!trimmed) return ''
    if (DATE_INPUT_PATTERN.test(trimmed)) return trimmed
    const date = new Date(trimmed)
    if (Number.isNaN(date.getTime())) return ''
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/** Prepend https:// when the user omits a scheme (empty stays empty). */
export function normalizeAppUrl(raw: string): string {
    const trimmed = raw.trim()
    if (!trimmed) return ''
    if (/^https?:\/\//i.test(trimmed)) return trimmed
    return `https://${trimmed}`
}

/**
 * App identity for a new project — same rules as Android
 * `AppProjectRepository.create`:
 * - `id`: UUID hex without dashes, first 12 chars
 * - `name`: `a` + first 8 chars of `id`
 * - `appId`: `com.luakotlin.shell.` + `name`
 */
export function createAppIdentity(): {
    id: string
    name: string
    appId: string
} {
    const id = crypto.randomUUID().replace(/-/g, '').slice(0, 12)
    const name = `a${id.slice(0, 8)}`
    return { id, name, appId: buildDefaultAppId(name) }
}

/** Default package / bundle id: `com.luakotlin.shell.{internalName}`. */
export function buildDefaultAppId(internalName: string): string {
    return `com.luakotlin.shell.${internalName}`
}
