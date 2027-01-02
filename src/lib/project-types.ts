import type { AppConfig } from '@/lib/app-config'

export type ProjectStatus = 'normal' | 'publishing' | 'banned'

/** Local / API project document — AppConfig plus optional cloud fields. */
export type ApiProject = AppConfig & {
    serverId?: number
    status?: ProjectStatus
    syncDirty?: boolean
}

export type ListProjectsParams = {
    page?: number
    limit?: number
    user_id?: number
    status?: ProjectStatus
}

export type ListProjectsResponse = {
    list: ApiProject[]
    total: number
}

export type CreateProjectParams = Partial<AppConfig> & {
    showName: string
}

export type CreateProjectResponse = {
    success: true
    id: string
}

export type UpdateProjectParams = Partial<AppConfig> & {
    id: string
}

export type UpdateProjectResponse = {
    success: true
}

export type DeleteProjectResponse = {
    success: true
}

export type ProjectErrorBody = {
    success?: false
    message?: string
}

export type AppsSyncSkipped = {
    name: string
    reason: 'stale'
    server: ApiProject
}

export type AppsSyncResult = {
    upserted: ApiProject[]
    skipped: AppsSyncSkipped[]
    errors: Array<{ name: string; message: string }>
}

/** Legacy packager Tauri project shape (kept for pack-api; not used by UI). */
export type ProjectSummary = {
    id: string
    name: string
    url: string
    description?: string
    iconPath?: string | null
    updatedAt: number
}

export type AppProject = {
    id: string
    name: string
    url: string
    packageId: string
    version: string
    description: string
    iconPath: string | null
    roundIcon: boolean
    network: boolean
    download: boolean
    debug: boolean
    windowPersist: boolean
    singleton: boolean
    windowMode: string
    windowWidth: number
    windowHeight: number
    safeArea: string
    orientation: string
    webClipFullScreen: boolean
    webClipRemovable: boolean
    webClipOrganization: string
    webClipDescription: string
    webClipExpirationDate: string
    webClipDurationUntilRemoval: number
    webClipConsentText: string
    webClipPayloadScope: string
    webClipRemovalDate: string
    injectJs: string
    /** 「开发调试」— pack/preview injects vConsole when true. */
    devtools: boolean
    /** 「禁止右键」— pack/preview injects context-menu block when true. */
    disableContextMenu: boolean
    /** 「Basic Auth」— prompt for HTTP Basic / Digest credentials when true. */
    basicAuth: boolean
    /** 「允许 CORS」— Windows pack/preview passes `--disable-web-security`. */
    allowCors: boolean
    /** 「开机自启」— Windows / macOS shells register a login item when true. */
    bootAutoStart: boolean
    /** 「Tauri API」— packed shells and preview expose APIs to any page. */
    tauriApi: boolean
    /** 「系统托盘」— minimize hides to tray; tray click restores the window. */
    tray: boolean
    /** 「消息通知」— page JS may call the standard Notification API. */
    notificationApi: boolean
    /** 「文件下载」— page downloads save to the OS Downloads folder. */
    fileDownload: boolean
    /** 「下载提示」— in-page toast for download start / finish / fail. */
    downloadToast: boolean
    /** 「下载通知」— system notice when a download finishes or fails. */
    downloadNotify: boolean
    /** 「外部打开正则」— matching full URLs open in the system browser. */
    externalOpenRegex: string
    /** Desktop window options packed into Windows / macOS shells and preview. */
    window?: import('@/lib/app-config').WindowConfig
    sourceType: string
    htmlDir: string
    htmlEntry: string
    /** Local path / data URL / CDN URL; empty means skip splash. */
    splashImage: string
    splashDurationMs: number
    splashClickUrl: string
    createdAt: number
    updatedAt: number
}
