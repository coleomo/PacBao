'use client'

import Link from 'next/link'
import dynamic from 'next/dynamic'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import {
    formErrorClass,
    formCheckboxClass,
    formInputClass,
    formLabelClass,
    formInputInnerClass,
    formInputShellClass,
    formInputSuffixButtonClass,
    windowSizeInputClass,
} from '@/components/app-detail/form-field-styles'
import { FormSingleSelect } from '@/components/app-detail/form-single-select'
import { AppIconEditor } from '@/components/app-detail/app-icon-editor'
import {
    AppDetailHeader,
    type DetailSection,
    type MoreMenuAction,
} from '@/components/app-detail/app-detail-header'
import {
    PublishDialog,
    type PublishDialogLabels,
    type PublishDialogMode,
} from '@/components/app-detail/publish-dialog'
import { ReleaseHistorySection } from '@/components/app-detail/release-history-section'
import {
    PhoneConfigSection,
    normalizePhoneOrientation,
    normalizePhoneSafeArea,
    type PhoneConfigLabels,
    type PhoneOrientationKey,
    type PhoneSafeAreaKey,
} from '@/components/app-detail/phone-config-section'
import {
    WebclipConfigSection,
    type WebclipConfigLabels,
} from '@/components/app-detail/webclip-config-section'
import {
    DesktopConfigSection,
    type DesktopConfigLabels,
    type DesktopWindowOptionKey,
} from '@/components/app-detail/desktop-config-section'
import {
    StartupConfigSection,
    type StartupConfigLabels,
} from '@/components/app-detail/startup-config-section'
import { headerIconButtonClass } from '@/components/home/header-actions'
import { useAuthUser } from '@/hooks/use-auth-user'
import { useIconSrc } from '@/hooks/use-icon-src'
import {
    APP_ICON_PLACEHOLDER_SRC,
    DEFAULT_ICON_BORDER_RADIUS,
    getDefaultIconTransform,
    type IconTransform,
} from '@/lib/app-icon-render'
import { MessageDialog } from '@/components/message-dialog'
import { ToastMessage } from '@/components/toast-message'
import { PageShell } from '@/components/layout/page-shell'
import { APP_DETAIL_STRINGS, type AppDetailStrings } from '@/locales/app-detail'
import { HOME_STRINGS } from '@/locales/home'
import { selectLocale, useLocaleStore } from '@/stores/locale-store'
import { resolveAppDetailId } from '@/lib/app-detail-route'
import { createBuildTask, BuildTaskApiError } from '@/lib/build-task-api'
import {
    FileApiError,
    pickPackIconSource,
    resolveIconPair,
    resolveIconUrl,
} from '@/lib/file-api'
import { migrateProjectIconsToDisk } from '@/lib/migrate-project-icons'
import {
    listenPackProgress,
    packAndroid,
    packIos,
    packMacos,
    packWebclip,
    packWindows,
    PackApiError,
    revealPath,
    templateEnsure,
} from '@/lib/pack-api'
import { openPreviewWindow } from '@/lib/preview-window'
import {
    htmlDirListEntries,
    htmlEntryOptionLabel,
    htmlPreviewErrorCode,
    htmlPreviewStart,
    htmlPreviewStop,
    pickDefaultHtmlEntry,
    type HtmlDirEntry,
} from '@/lib/html-preview-api'
import { pickLocalDirectory } from '@/lib/pick-directory'
import { useTauriDesktop } from '@/hooks/use-tauri-desktop'
import {
    createDefaultWebclipConfig,
    createDefaultWindowConfig,
    DEFAULT_SPLASH_DURATION_MS,
    isValidExternalOpenRegex,
    normalizeAppConfig,
    normalizeSplashDurationMs,
    splashCacheAppId,
    type AppConfig,
    type WebclipConfig,
    type WindowConfig,
} from '@/lib/app-config'
import type { AppProject } from '@/lib/project-types'
import {
    applyMobilePublishToAppConfig,
    applyPublishToAppConfig,
    buildMobilePublishTaskPayload,
    buildPublishTaskPayload,
    DEFAULT_MOBILE_PUBLISH_DIALOG_PLATFORMS,
    DEFAULT_PUBLISH_DIALOG_PLATFORMS,
    isPublishPlatformPackEnabled,
    PUBLISH_METHOD_CLOUD,
    PUBLISH_METHOD_LOCAL,
    PUBLISH_METHOD_ELECTRON,
    PUBLISH_PLATFORM_ANDROID,
    PUBLISH_PLATFORM_IOS,
    PUBLISH_PLATFORM_IOSCLIP,
    PUBLISH_PLATFORM_WINDOWS,
    PUBLISH_PLATFORM_MACOS,
    PUBLISH_PLATFORM_LINUX_ARM,
    PUBLISH_PLATFORM_LINUX_X64,
    PUBLISH_PLATFORM_MAC_ARM,
    PUBLISH_PLATFORM_MAC_X64,
    PUBLISH_PLATFORM_WIN_ARM,
    PUBLISH_PLATFORM_WIN_X64,
    type PublishFormValues,
} from '@/lib/publish'
import type { PackEnabledConfig } from '@/lib/update-manifest'
import { useLoadingStore } from '@/stores/loading-store'
import {
    localPackAppType,
    usePackHistoryStore,
} from '@/stores/pack-history-store'
import { usePackStore } from '@/stores/pack-store'
import {
    selectPackEnabled,
    useRemoteConfigStore,
} from '@/stores/remote-config-store'
import {
    deleteProject as deleteProjectApi,
    getProject,
    ProjectApiError,
    updateProject as updateProjectApi,
} from '@/lib/project-api'
import {
    selectProjectById,
    selectUpdateProject,
    selectUpsertProject,
    useProjectStore,
} from '@/stores/project-store'

const ScriptEditorSection = dynamic(
    () =>
        import('@/components/app-detail/script-editor-section').then(
            (mod) => mod.ScriptEditorSection
        ),
    {
        ssr: false,
        loading: () => (
            <div className="flex min-h-[28rem] items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-950 text-sm text-zinc-400 dark:border-zinc-700">
                Loading editor?
            </div>
        ),
    }
)

type FormFields = 'showName' | 'url' | 'appId' | 'version'

type WindowMode = 'desktop' | 'android' | 'ios' | 'ipad' | 'custom'

const WINDOW_SIZE_PRESETS: Record<
    Exclude<WindowMode, 'custom'>,
    { width: number; height: number }
> = {
    desktop: { width: 1200, height: 800 },
    android: { width: 360, height: 800 },
    ios: { width: 375, height: 812 },
    ipad: { width: 768, height: 1024 },
}

const WINDOW_MODES = new Set<WindowMode>([
    'desktop',
    'android',
    'ios',
    'ipad',
    'custom',
])

const versionPattern = /^\d+\.\d+\.\d+$/

const AUTO_SAVE_DELAY_MS = 700

type FormSnapshotInput = {
    showName: string
    url: string
    htmlDir: string
    htmlEntry: string
    appId: string
    version: string
    description: string
    keepWindow: boolean
    singleton: boolean
    /** Development debug — maps to root `devtools`. */
    devtools: boolean
    disableContextMenu: boolean
    basicAuth: boolean
    allowCors: boolean
    bootAutoStart: boolean
    tauriApi: boolean
    tray: boolean
    notificationApi: boolean
    fileDownload: boolean
    downloadToast: boolean
    downloadNotify: boolean
    windowMode: WindowMode
    windowWidth: number
    windowHeight: number
    windowConfig: WindowConfig
    userAgent: string
    proxyUrl: string
    additionalBrowserArgs: string
    externalOpenRegex: string
    icon: string
    iconSource: string
    iconRadius: number
    iconTransform: IconTransform
    safeArea: PhoneSafeAreaKey
    orientation: PhoneOrientationKey
    splashImage: string
    splashDurationMs: number
    splashClickUrl: string
    webclip: WebclipConfig
    injectJs: string
}

function resolveWindowMode(raw: string): WindowMode {
    return WINDOW_MODES.has(raw as WindowMode) ? (raw as WindowMode) : 'custom'
}

function buildFormSnapshot(input: FormSnapshotInput): string {
    return JSON.stringify({
        showName: input.showName.trim(),
        url: input.url.trim(),
        htmlDir: input.htmlDir.trim(),
        htmlEntry: input.htmlEntry.trim(),
        appId: input.appId.trim(),
        version: input.version.trim() || '1.0.0',
        description: input.description.trim(),
        keepWindow: input.keepWindow,
        singleton: input.singleton,
        devtools: input.devtools,
        disableContextMenu: input.disableContextMenu,
        basicAuth: input.basicAuth,
        allowCors: input.allowCors,
        bootAutoStart: input.bootAutoStart,
        tauriApi: input.tauriApi,
        tray: input.tray,
        notificationApi: input.notificationApi,
        fileDownload: input.fileDownload,
        downloadToast: input.downloadToast,
        downloadNotify: input.downloadNotify,
        windowMode: input.windowMode,
        windowWidth: input.windowWidth,
        windowHeight: input.windowHeight,
        windowConfig: input.windowConfig,
        userAgent: input.userAgent.trim(),
        proxyUrl: input.proxyUrl.trim(),
        additionalBrowserArgs: input.additionalBrowserArgs.trim(),
        externalOpenRegex: (input.externalOpenRegex ?? '').trim(),
        icon: input.icon,
        iconSource: input.iconSource,
        iconRadius: input.iconRadius,
        iconTransform: input.iconTransform,
        safeArea: input.safeArea,
        orientation: input.orientation,
        splashImage: input.splashImage,
        splashDurationMs: input.splashDurationMs,
        splashClickUrl: input.splashClickUrl.trim(),
        webclip: createDefaultWebclipConfig(input.webclip),
        injectJs: input.injectJs,
    })
}

/** Store/API accept nested merges; types expose full AppConfig nests. */
function asAppConfigPatch(
    patch: Omit<Partial<AppConfig>, 'desktop' | 'mobile' | 'webclip' | 'window' | 'launch'> & {
        desktop?: Partial<AppConfig['desktop']>
        mobile?: Partial<AppConfig['mobile']>
        webclip?: Partial<AppConfig['webclip']>
        window?: Partial<AppConfig['window']>
        launch?: Partial<AppConfig['launch']>
    }
): Partial<AppConfig> {
    return patch as Partial<AppConfig>
}

function buildLocalPackProject(input: {
    id: string
    name: string
    url: string
    packageId: string
    version: string
    description: string
    icon: string
    debug: boolean
    windowPersist: boolean
    singleton: boolean
    htmlDir: string
    htmlEntry: string
    createdAt: number
    safeArea: string
    orientation: string
    splashImage: string
    splashDurationMs: number
    splashClickUrl: string
    webclip: WebclipConfig
    injectJs: string
    devtools: boolean
    disableContextMenu: boolean
    basicAuth: boolean
    allowCors: boolean
    bootAutoStart: boolean
    tauriApi: boolean
    tray: boolean
    notificationApi: boolean
    fileDownload: boolean
    downloadToast: boolean
    downloadNotify: boolean
    externalOpenRegex: string
    windowWidth: number
    windowHeight: number
    window: WindowConfig
}): AppProject {
    const now = Date.now()
    const htmlDir = input.htmlDir.trim()
    return {
        id: input.id,
        name: input.name,
        url: htmlDir ? '' : input.url,
        packageId: input.packageId,
        version: input.version,
        description: input.description,
        // May be a data/blob URL; packAndroid materializes it to a temp file.
        iconPath: input.icon.trim() || null,
        roundIcon: true,
        network: true,
        download: true,
        debug: input.debug,
        windowPersist: input.windowPersist,
        singleton: input.singleton,
        windowMode: 'desktop',
        windowWidth: input.windowWidth,
        windowHeight: input.windowHeight,
        window: {
            ...input.window,
            width: input.windowWidth,
            height: input.windowHeight,
        },
        safeArea: normalizePhoneSafeArea(input.safeArea),
        orientation: normalizePhoneOrientation(input.orientation),
        webClipFullScreen: input.webclip.webClipFullScreen,
        webClipRemovable: input.webclip.webClipRemovable,
        webClipOrganization: input.webclip.webClipOrganization.trim(),
        webClipDescription:
            input.webclip.webClipDescription.trim() || input.description,
        webClipExpirationDate: input.webclip.webClipExpirationDate.trim(),
        webClipDurationUntilRemoval:
            input.webclip.webClipDurationUntilRemoval,
        webClipConsentText: input.webclip.webClipConsentText.trim(),
        webClipPayloadScope: input.webclip.webClipPayloadScope,
        webClipRemovalDate: input.webclip.webClipRemovalDate.trim(),
        injectJs: input.injectJs,
        devtools: input.devtools,
        disableContextMenu: input.disableContextMenu,
        basicAuth: input.basicAuth,
        allowCors: input.allowCors,
        bootAutoStart: input.bootAutoStart,
        tauriApi: input.tauriApi,
        tray: input.tray,
        notificationApi: input.notificationApi,
        fileDownload: input.fileDownload,
        downloadToast: input.downloadToast,
        downloadNotify: input.downloadNotify,
        externalOpenRegex: (input.externalOpenRegex ?? '').trim(),
        sourceType: htmlDir ? 'html' : 'url',
        htmlDir,
        htmlEntry: htmlDir ? input.htmlEntry.trim() : '',
        splashImage: input.splashImage.trim(),
        splashDurationMs: normalizeSplashDurationMs(input.splashDurationMs),
        splashClickUrl: input.splashClickUrl.trim(),
        createdAt: input.createdAt,
        updatedAt: now,
    }
}

function publishDialogLabels(
    t: AppDetailStrings,
    packEnabled: PackEnabledConfig,
    htmlFolderMode: boolean,
): PublishDialogLabels {
    const packDisabled = (platform: string) => {
        if (htmlFolderMode && platform === PUBLISH_PLATFORM_IOSCLIP) {
            return true
        }
        return !isPublishPlatformPackEnabled(packEnabled, platform)
    }

    return {
        title: t.publishDialogTitle,
        closeAria: t.publishDialogClose,
        methodLabel: t.publishMethodLabel,
        platformLabel: t.publishPlatformLabel,
        platformPlaceholder: t.publishPlatformPlaceholder,
        descriptionLabel: t.publishDescriptionLabel,
        descriptionPlaceholder: t.publishDescriptionPlaceholder,
        cancel: t.publishCancel,
        confirm: t.publishConfirm,
        platformRequired: t.publishPlatformRequired,
        methods: [
            { value: PUBLISH_METHOD_LOCAL, label: t.publishMethodLocal },
            {
                value: PUBLISH_METHOD_CLOUD,
                label: t.publishMethodCloud,
                disabled: true,
            },
            {
                value: PUBLISH_METHOD_ELECTRON,
                label: t.publishMethodElectron,
                disabled: true,
            },
        ],
        platformGroups: [
            {
                id: 'windows',
                label: t.publishPlatformGroupWindows,
                children: [
                    {
                        value: PUBLISH_PLATFORM_WIN_X64,
                        label: t.publishPlatformWindowsX64,
                        disabled: packDisabled(PUBLISH_PLATFORM_WIN_X64),
                    },
                    {
                        value: PUBLISH_PLATFORM_WIN_ARM,
                        label: t.publishPlatformWindowsArm64,
                        disabled: packDisabled(PUBLISH_PLATFORM_WIN_ARM),
                    },
                ],
            },
            {
                id: 'macos',
                label: t.publishPlatformGroupMacos,
                children: [
                    {
                        value: PUBLISH_PLATFORM_MAC_X64,
                        label: t.publishPlatformMacIntelX64,
                        disabled: packDisabled(PUBLISH_PLATFORM_MAC_X64),
                    },
                    {
                        value: PUBLISH_PLATFORM_MAC_ARM,
                        label: t.publishPlatformMacAppleSilicon,
                        disabled: packDisabled(PUBLISH_PLATFORM_MAC_ARM),
                    },
                ],
            },
            {
                id: 'linux',
                label: t.publishPlatformGroupLinux,
                children: [
                    {
                        value: PUBLISH_PLATFORM_LINUX_X64,
                        label: t.publishPlatformLinuxX64,
                    },
                    {
                        value: PUBLISH_PLATFORM_LINUX_ARM,
                        label: t.publishPlatformLinuxArm64,
                    },
                ],
            },
        ],
        localPlatformOptions: [
            {
                value: PUBLISH_PLATFORM_ANDROID,
                label: t.publishLocalPlatformAndroid,
                disabled: packDisabled(PUBLISH_PLATFORM_ANDROID),
            },
            {
                value: PUBLISH_PLATFORM_IOS,
                label: t.publishLocalPlatformIos,
                disabled: packDisabled(PUBLISH_PLATFORM_IOS),
            },
            {
                value: PUBLISH_PLATFORM_IOSCLIP,
                label: t.publishLocalPlatformWebclip,
                disabled: packDisabled(PUBLISH_PLATFORM_IOSCLIP),
            },
            {
                value: PUBLISH_PLATFORM_WINDOWS,
                label: t.publishLocalPlatformWindows,
                disabled: packDisabled(PUBLISH_PLATFORM_WINDOWS),
            },
            {
                value: PUBLISH_PLATFORM_MACOS,
                label: t.publishLocalPlatformMacos,
                disabled: packDisabled(PUBLISH_PLATFORM_MACOS),
            },
        ],
    }
}

function mobilePublishDialogLabels(
    t: AppDetailStrings,
    packEnabled: PackEnabledConfig,
    htmlFolderMode: boolean,
): PublishDialogLabels {
    const packDisabled = (platform: string) =>
        htmlFolderMode || !isPublishPlatformPackEnabled(packEnabled, platform)

    return {
        title: t.publishDialogTitle,
        closeAria: t.publishDialogClose,
        methodLabel: '',
        platformLabel: t.publishPlatformLabel,
        platformPlaceholder: t.publishPlatformPlaceholder,
        descriptionLabel: t.publishDescriptionLabel,
        descriptionPlaceholder: t.publishDescriptionPlaceholder,
        cancel: t.publishCancel,
        confirm: t.publishConfirm,
        platformRequired: t.publishPlatformRequired,
        methods: [],
        platformGroups: [],
        platformOptions: [
            {
                value: PUBLISH_PLATFORM_ANDROID,
                label: t.publishMobilePlatformAndroid,
                disabled: packDisabled(PUBLISH_PLATFORM_ANDROID),
            },
            {
                value: PUBLISH_PLATFORM_IOS,
                label: t.publishMobilePlatformIos,
                disabled: packDisabled(PUBLISH_PLATFORM_IOS),
            },
            {
                value: PUBLISH_PLATFORM_IOSCLIP,
                label: t.publishMobilePlatformIosclip,
                disabled: packDisabled(PUBLISH_PLATFORM_IOSCLIP),
            },
        ],
    }
}

function releaseHistoryLabels(t: AppDetailStrings) {
    return {
        title: t.releaseHistory,
        colAppName: t.releaseHistoryColAppName,
        colVersion: t.releaseHistoryColVersion,
        colDownloadLink: t.releaseHistoryColDownloadLink,
        colAppType: t.releaseHistoryColAppType,
        colAppSize: t.releaseHistoryColAppSize,
        colPublishedAt: t.releaseHistoryColPublishedAt,
        colActions: t.releaseHistoryColActions,
        download: t.releaseHistoryDownload,
        showInFolder: t.releaseHistoryShowInFolder,
        delete: t.releaseHistoryDelete,
        deleteConfirm: t.releaseHistoryDeleteConfirm,
        cancel: t.publishCancel,
        confirm: t.publishConfirm,
        empty: t.releaseHistoryEmpty,
        downloadLinkAria: t.releaseHistoryDownloadLinkAria,
        upload: t.releaseHistoryUpload,
        uploading: t.releaseHistoryUploading,
        copyLink: t.releaseHistoryCopyLink,
        copied: t.releaseHistoryCopied,
        uploadNeedLogin: t.releaseHistoryUploadNeedLogin,
        uploadMissingFile: t.releaseHistoryUploadMissingFile,
        uploadTooLarge: t.releaseHistoryUploadTooLarge,
        uploadFailed: t.releaseHistoryUploadFailed,
        deleteNeedLogin: t.releaseHistoryDeleteNeedLogin,
        deleteFailed: t.releaseHistoryDeleteFailed,
        appTypes: {
            android: t.releaseHistoryAppTypeAndroid,
            ios: t.releaseHistoryAppTypeIos,
            iosclip: t.releaseHistoryAppTypeIosclip,
            windows: t.releaseHistoryAppTypeWindows,
            macos: t.releaseHistoryAppTypeMacos,
            linux: t.releaseHistoryAppTypeLinux,
            web: t.releaseHistoryAppTypeWeb,
        },
    }
}

function phoneConfigLabels(t: AppDetailStrings): PhoneConfigLabels {
    return {
        safeAreaLabel: t.phoneSafeAreaLabel,
        orientationLabel: t.phoneOrientationLabel,
        safeAreaOptions: {
            all: t.phoneSafeAreaAll,
            hide_bottom: t.phoneSafeAreaKeepTop,
            hide_top: t.phoneSafeAreaKeepBottom,
            transparent: t.phoneSafeAreaTransparent,
            hide_all: t.phoneSafeAreaFullscreen,
        },
        orientationOptions: {
            all: t.phoneOrientationAll,
            portrait: t.phoneOrientationPortrait,
            landscape: t.phoneOrientationLandscape,
        },
        permissionsTitle: t.phonePermissionsTitle,
        permissions: {
            networkAccess: t.phonePermNetworkAccess,
            downloadFiles: t.phonePermDownloadFiles,
            debugDev: t.phonePermDebugDev,
            location: t.phonePermLocation,
            photosFiles: t.phonePermPhotosFiles,
            disableCache: t.phonePermDisableCache,
            cameraVideo: t.phonePermCameraVideo,
            backgroundPlay: t.phonePermBackgroundPlay,
            videoFullscreen: t.phonePermVideoFullscreen,
            preventScreenshot: t.phonePermPreventScreenshot,
            bluetooth: t.phonePermBluetooth,
            openExternalApp: t.phonePermOpenExternalApp,
            notifications: t.phonePermNotifications,
            vibration: t.phonePermVibration,
            clipboard: t.phonePermClipboard,
            phoneCall: t.phonePermPhoneCall,
            microphone: t.phonePermMicrophone,
            keepScreenOn: t.phonePermKeepScreenOn,
            bootAutoStart: t.phonePermBootAutoStart,
            swipeBack: t.phonePermSwipeBack,
        },
    }
}

function webclipConfigLabels(t: AppDetailStrings): WebclipConfigLabels {
    return {
        title: t.phoneWebClipTitle,
        fullscreen: t.phoneWebClipFullscreen,
        allowDelete: t.phoneWebClipAllowDelete,
        orgName: t.phoneWebClipOrgName,
        orgNamePlaceholder: t.phoneWebClipOrgNamePlaceholder,
        desc: t.phoneWebClipDesc,
        descPlaceholder: t.phoneWebClipDescPlaceholder,
        expirationDate: t.phoneWebClipExpirationDate,
        expirationDateHint: t.phoneWebClipExpirationDateHint,
        durationUntilRemoval: t.phoneWebClipDurationUntilRemoval,
        durationUntilRemovalPlaceholder:
            t.phoneWebClipDurationUntilRemovalPlaceholder,
        durationUntilRemovalHint: t.phoneWebClipDurationUntilRemovalHint,
        consentText: t.phoneWebClipConsentText,
        consentTextPlaceholder: t.phoneWebClipConsentTextPlaceholder,
        payloadScope: t.phoneWebClipPayloadScope,
        payloadScopeUnset: t.phoneWebClipPayloadScopeUnset,
        payloadScopeUser: t.phoneWebClipPayloadScopeUser,
        payloadScopeSystem: t.phoneWebClipPayloadScopeSystem,
        removalDate: t.phoneWebClipRemovalDate,
        removalDateHint: t.phoneWebClipRemovalDateHint,
        clearDate: t.phoneWebClipClearDate,
    }
}

/** Map window option keys to localized labels. */
function desktopWindowOptionLabels(
    t: AppDetailStrings
): Record<DesktopWindowOptionKey, string> {
    return {
        dragDropEnabled: t.desktopWinDragDropEnabled,
        center: t.desktopWinCenter,
        closable: t.desktopWinClosable,
        resizable: t.desktopWinResizable,
        fullscreen: t.desktopWinFullscreen,
        focus: t.desktopWinFocus,
        transparent: t.desktopWinTransparent,
        maximized: t.desktopWinMaximized,
        visible: t.desktopWinVisible,
        decorations: t.desktopWinDecorations,
        alwaysOnTop: t.desktopWinAlwaysOnTop,
        alwaysOnBottom: t.desktopWinAlwaysOnBottom,
        contentProtected: t.desktopWinContentProtected,
        skipTaskbar: t.desktopWinSkipTaskbar,
        shadow: t.desktopWinShadow,
        maximizable: t.desktopWinMaximizable,
        minimizable: t.desktopWinMinimizable,
        acceptFirstMouse: t.desktopWinAcceptFirstMouse,
        hiddenTitle: t.desktopWinHiddenTitle,
        zoomHotkeysEnabled: t.desktopWinZoomHotkeysEnabled,
        javascriptDisabled: t.desktopWinJavascriptDisabled,
        incognito: t.desktopWinIncognito,
        focusable: t.desktopWinFocusable,
        preventOverflow: t.desktopWinPreventOverflow,
        browserAcceleratorKeys: t.desktopWinBrowserAcceleratorKeys,
        allowLinkPreview: t.desktopWinAllowLinkPreview,
    }
}

function desktopConfigLabels(t: AppDetailStrings): DesktopConfigLabels {
    return {
        featuresTitle: t.desktopFeaturesTitle,
        windowOptionsTitle: t.desktopWindowOptionsTitle,
        features: {
            keepWindow: t.keepWindowLabel,
            singleton: t.singletonModeLabel,
            disableContextMenu: t.desktopFeatureDisableContextMenu,
            allowCors: t.desktopFeatureAllowCors,
            bootAutoStart: t.desktopFeatureBootAutoStart,
            tauriApi: t.desktopWinTauriApi,
            tray: t.desktopFeatureTray,
            downloadToast: t.desktopFeatureDownloadToast,
            downloadNotify: t.desktopFeatureDownloadNotify,
        },
        windowOptions: desktopWindowOptionLabels(t),
        additionalBrowserArgsLabel: t.additionalBrowserArgsLabel,
        additionalBrowserArgsPlaceholder: t.additionalBrowserArgsPlaceholder,
        externalOpenRegexLabel: t.externalOpenRegexLabel,
        externalOpenRegexPlaceholder: t.externalOpenRegexPlaceholder,
        externalOpenRegexHint: t.externalOpenRegexHint,
        minWidth: t.desktopWinMinWidth,
        minHeight: t.desktopWinMinHeight,
        maxWidth: t.desktopWinMaxWidth,
        maxHeight: t.desktopWinMaxHeight,
        posX: t.desktopWinPosX,
        posY: t.desktopWinPosY,
        zoomPercent: t.desktopWinZoomPercent,
        theme: t.desktopWinTheme,
        themeSystem: t.desktopWinThemeSystem,
        themeLight: t.desktopWinThemeLight,
        themeDark: t.desktopWinThemeDark,
        titleBarStyle: t.desktopWinTitleBarStyle,
        titleBarVisible: t.desktopWinTitleBarVisible,
        titleBarTransparent: t.desktopWinTitleBarTransparent,
        titleBarOverlay: t.desktopWinTitleBarOverlay,
        backgroundColor: t.desktopWinBackgroundColor,
        backgroundColorPlaceholder: t.desktopWinBackgroundColorPlaceholder,
        backgroundThrottling: t.desktopWinBackgroundThrottling,
    }
}

function startupConfigLabels(t: AppDetailStrings): StartupConfigLabels {
    return {
        splashTitle: t.startupSplashTitle,
        splashEnabled: t.startupSplashEnabled,
        splashImage: t.startupSplashImage,
        splashUpload: t.startupSplashUpload,
        splashClear: t.startupSplashClear,
        splashHint: t.startupSplashHint,
        splashDurationLabel: t.startupSplashDurationLabel,
        splashDurationPlaceholder: t.startupSplashDurationPlaceholder,
        splashDurationUnit: t.startupSplashDurationUnit,
        splashClickUrlLabel: t.startupSplashClickUrlLabel,
        splashClickUrlPlaceholder: t.startupSplashClickUrlPlaceholder,
        authModeLabel: t.startupAuthModeLabel,
        authModeNone: t.startupAuthModeNone,
        authModeAlways: t.startupAuthModeAlways,
        authModeOnce: t.startupAuthModeOnce,
        authModeOnline: t.startupAuthModeOnline,
        authThemeLabel: t.startupAuthThemeLabel,
        authThemeDark: t.startupAuthThemeDark,
        authThemeLight: t.startupAuthThemeLight,
        authThemeSystem: t.startupAuthThemeSystem,
        passwordStyleLabel: t.startupPasswordStyleLabel,
        passwordStyleFlat: t.startupPasswordStyleFlat,
        passwordStyleCard: t.startupPasswordStyleCard,
        authTitleLabel: t.startupAuthTitleLabel,
        authTitlePlaceholder: t.startupAuthTitlePlaceholder,
        passwordPlaceholderLabel: t.startupPasswordPlaceholderLabel,
        passwordPlaceholderHint: t.startupPasswordPlaceholderHint,
        defaultPasswordLabel: t.startupDefaultPasswordLabel,
        defaultPasswordPlaceholder: t.startupDefaultPasswordPlaceholder,
        authButtonLabel: t.startupAuthButtonLabel,
        authButtonPlaceholder: t.startupAuthButtonPlaceholder,
        authHintLabel: t.startupAuthHintLabel,
        authHintPlaceholder: t.startupAuthHintPlaceholder,
        authErrorLabel: t.startupAuthErrorLabel,
        authErrorPlaceholder: t.startupAuthErrorPlaceholder,
    }
}

function isValidUrl(value: string) {
    try {
        const url = new URL(value)
        return url.protocol === 'http:' || url.protocol === 'https:'
    } catch {
        return false
    }
}

/** Required software-config fields for preview and pack/publish. */
function collectRequiredConfigErrors(
    input: Pick<FormSnapshotInput, 'showName' | 'url' | 'htmlDir' | 'appId' | 'version'>,
    t: AppDetailStrings
): Partial<Record<FormFields, string>> {
    const next: Partial<Record<FormFields, string>> = {}
    if (!input.showName.trim()) next.showName = t.appNameRequired
    if (!input.appId.trim()) next.appId = t.appIdRequired
    const trimmedHtmlDir = input.htmlDir.trim()
    const trimmedUrl = input.url.trim()
    if (!trimmedHtmlDir) {
        if (!trimmedUrl) {
            next.url = t.websiteUrlRequired
        } else if (!isValidUrl(trimmedUrl)) {
            next.url = t.websiteUrlInvalid
        }
    }
    const trimmedVersion = input.version.trim()
    if (!trimmedVersion) {
        next.version = t.versionRequired
    } else if (!versionPattern.test(trimmedVersion)) {
        next.version = t.versionInvalid
    }
    return next
}

function readImageAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as string)
        reader.onerror = reject
        reader.readAsDataURL(file)
    })
}

export function AppDetailPageClient() {
    const router = useRouter()
    const pathname = usePathname()
    const searchParams = useSearchParams()
    const id = resolveAppDetailId(pathname, searchParams.toString())
    const locale = useLocaleStore(selectLocale)
    const homeT = HOME_STRINGS[locale]
    const t = APP_DETAIL_STRINGS[locale]
    const isTauriDesktop = useTauriDesktop()
    const packEnabled = useRemoteConfigStore(selectPackEnabled)
    const project = useProjectStore(selectProjectById(id))
    const upsertProject = useProjectStore(selectUpsertProject)
    const updateProject = useProjectStore(selectUpdateProject)
    const iconInputId = useId()

    const [hydrated, setHydrated] = useState(false)
    const [detailStatus, setDetailStatus] = useState<
        'loading' | 'ready' | 'not-found' | 'error'
    >('loading')
    const [detailError, setDetailError] = useState('')
    const { user: authUser } = useAuthUser()
    const [showName, setShowName] = useState('')
    const [isAppPublic, setIsAppPublic] = useState(false)
    const [url, setUrl] = useState('')
    const [htmlDir, setHtmlDir] = useState('')
    const [htmlEntry, setHtmlEntry] = useState('')
    const [htmlEntries, setHtmlEntries] = useState<HtmlDirEntry[]>([])
    const [appId, setAppId] = useState('')
    const [isCompanyOwner, setIsCompanyOwner] = useState(false)
    const [version, setVersion] = useState('')
    const [description, setDescription] = useState('')
    const [windowMode, setWindowMode] = useState<WindowMode>('desktop')
    const [windowWidth, setWindowWidth] = useState(
        WINDOW_SIZE_PRESETS.desktop.width
    )
    const [windowHeight, setWindowHeight] = useState(
        WINDOW_SIZE_PRESETS.desktop.height
    )
    const [windowConfig, setWindowConfig] = useState<WindowConfig>(() =>
        createDefaultWindowConfig(),
    )
    const [userAgent, setUserAgent] = useState('')
    const [proxyUrl, setProxyUrl] = useState('')
    const [additionalBrowserArgs, setAdditionalBrowserArgs] = useState('')
    const [externalOpenRegex, setExternalOpenRegex] = useState('')
    const [keepWindow, setKeepWindow] = useState(true)
    const [singleton, setSingleton] = useState(true)
    const [devtools, setDevtools] = useState(false)
    const [disableContextMenu, setDisableContextMenu] = useState(false)
    const [basicAuth, setBasicAuth] = useState(false)
    const [allowCors, setAllowCors] = useState(false)
    const [bootAutoStart, setBootAutoStart] = useState(false)
    const [tauriApi, setTauriApi] = useState(true)
    const [tray, setTray] = useState(false)
    const [notificationApi, setNotificationApi] = useState(false)
    const [fileDownload, setFileDownload] = useState(false)
    const [downloadToast, setDownloadToast] = useState(false)
    const [downloadNotify, setDownloadNotify] = useState(false)
    const [safeArea, setSafeArea] = useState<PhoneSafeAreaKey>('all')
    const [orientation, setOrientation] = useState<PhoneOrientationKey>('all')
    const [splashImage, setSplashImage] = useState('')
    const [splashDurationMs, setSplashDurationMs] = useState(
        DEFAULT_SPLASH_DURATION_MS,
    )
    const [splashClickUrl, setSplashClickUrl] = useState('')
    const [webclip, setWebclip] = useState<WebclipConfig>(
        createDefaultWebclipConfig(),
    )
    const [injectJs, setInjectJs] = useState('')
    const [icon, setIcon] = useState('')
    const [iconSource, setIconSource] = useState('')
    const iconDisplaySrc = useIconSrc(icon, id)
    const splashDisplaySrc = useIconSrc(splashImage, splashCacheAppId(id))
    const [iconRadius, setIconRadius] = useState(
        DEFAULT_ICON_BORDER_RADIUS
    )
    const [iconTransform, setIconTransform] = useState<IconTransform>(
        getDefaultIconTransform()
    )
    const [iconEditorOpen, setIconEditorOpen] = useState(false)
    const [editorSource, setEditorSource] = useState('')
    const [errors, setErrors] = useState<Partial<Record<FormFields, string>>>(
        {}
    )
    const [saveStatus, setSaveStatus] = useState<'idle' | 'error'>('idle')
    const [saveError, setSaveError] = useState('')
    const [saveToastOpen, setSaveToastOpen] = useState(false)
    const closeSaveToast = useCallback(() => setSaveToastOpen(false), [])
    const [publishDialogOpen, setPublishDialogOpen] = useState(false)
    const [publishMode, setPublishMode] = useState<PublishDialogMode>('desktop')
    const [publishing, setPublishing] = useState(false)
    const [publishError, setPublishError] = useState('')
    const [activeSection, setActiveSection] = useState<DetailSection>('basic')
    const [isDeleting, setIsDeleting] = useState(false)
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
    const [deleteAlert, setDeleteAlert] = useState<{
        open: boolean
        message: string
    }>({ open: false, message: '' })
    const iconInputRef = useRef<HTMLInputElement>(null)
    const skipAutoSaveRef = useRef(true)
    const previewOpeningRef = useRef(false)
    const hydratedFormIdRef = useRef<string | null>(null)
    const lastSavedSnapshotRef = useRef('')
    const savingRef = useRef(false)
    const pendingSaveRef = useRef(false)
    const formValuesRef = useRef({
        showName,
        url,
        htmlDir,
        htmlEntry,
        appId,
        version,
        description,
        keepWindow,
        singleton,
        devtools,
        disableContextMenu,
        basicAuth,
        allowCors,
        bootAutoStart,
        tauriApi,
        tray,
        notificationApi,
        fileDownload,
        downloadToast,
        downloadNotify,
        windowMode,
        windowWidth,
        windowHeight,
        windowConfig,
        userAgent,
        proxyUrl,
        additionalBrowserArgs,
        externalOpenRegex,
        icon,
        iconSource,
        iconRadius,
        iconTransform,
        safeArea,
        orientation,
        splashImage,
        splashDurationMs,
        splashClickUrl,
        webclip,
        injectJs,
        project,
        authUserId: authUser?.id as number | string | undefined,
    })
    formValuesRef.current = {
        showName,
        url,
        htmlDir,
        htmlEntry,
        appId,
        version,
        description,
        keepWindow,
        singleton,
        devtools,
        disableContextMenu,
        basicAuth,
        allowCors,
        bootAutoStart,
        tauriApi,
        tray,
        notificationApi,
        fileDownload,
        downloadToast,
        downloadNotify,
        windowMode,
        windowWidth,
        windowHeight,
        windowConfig,
        userAgent,
        proxyUrl,
        additionalBrowserArgs,
        externalOpenRegex,
        icon,
        iconSource,
        iconRadius,
        iconTransform,
        safeArea,
        orientation,
        splashImage,
        splashDurationMs,
        splashClickUrl,
        webclip,
        injectJs,
        project,
        authUserId: authUser?.id,
    }

    useEffect(() => {
        setHydrated(true)
    }, [])

    useEffect(() => {
        hydratedFormIdRef.current = null
        skipAutoSaveRef.current = true
        lastSavedSnapshotRef.current = ''
        pendingSaveRef.current = false
        setSaveStatus('idle')
        setSaveError('')
    }, [id])

    const loadProjectDetail = useCallback(async () => {
        if (!id) {
            setDetailStatus('not-found')
            return
        }

        const existing = useProjectStore
            .getState()
            .projects.find((item) => item.id === id)

        // Prefer local store so UI works without a backend.
        if (existing) {
            await migrateProjectIconsToDisk()
            setDetailStatus('ready')
            return
        }

        setDetailStatus('loading')
        setDetailError('')
        try {
            const data = await getProject(id)
            upsertProject(data)
            setDetailStatus('ready')
        } catch (err) {
            if (err instanceof ProjectApiError && err.code === 404) {
                setDetailStatus('not-found')
                return
            }
            setDetailStatus('error')
            setDetailError(
                err instanceof ProjectApiError
                    ? err.message
                    : t.loadDetailFailed
            )
        }
    }, [id, upsertProject, t.loadDetailFailed])

    useEffect(() => {
        if (!hydrated) return
        void loadProjectDetail()
    }, [hydrated, loadProjectDetail])

    useEffect(() => {
        if (!project || detailStatus !== 'ready') return
        if (hydratedFormIdRef.current === id) return

        hydratedFormIdRef.current = id
        skipAutoSaveRef.current = true

        const desktop = project.desktop
        const win = project.window
        const nextWindowMode = resolveWindowMode(desktop.windowMode)
        const nextKeepWindow = desktop.keepWindow
        const nextSingleton = desktop.singleton
        const nextDevtools = project.devtools
        const nextDisableContextMenu = desktop.disableContextMenu
        const nextBasicAuth = desktop.basicAuth === true
        const nextAllowCors = desktop.allowCors
        const nextBootAutoStart = project.mobile.bootAutoStart
        const nextTauriApi = desktop.tauriApi
        const nextTray = desktop.tray
        const nextNotificationApi = desktop.notificationApi === true
        const nextFileDownload = desktop.fileDownload === true
        const nextDownloadToast = desktop.downloadToast === true
        const nextDownloadNotify = desktop.downloadNotify === true
        const nextSafeArea = normalizePhoneSafeArea(project.mobile.safeArea)
        const nextOrientation = normalizePhoneOrientation(
            project.mobile.orientation,
        )
        const nextSplashImage = project.launch.splashImage
        const nextSplashDurationMs = normalizeSplashDurationMs(
            project.launch.splashDurationMs,
        )
        const nextSplashClickUrl = project.launch.splashClickUrl
        const nextWebclip = createDefaultWebclipConfig(project.webclip)

        setShowName(project.showName)
        setIsAppPublic(false)
        setUrl(project.url)
        setHtmlDir(project.htmlDir)
        setHtmlEntry(project.htmlEntry)
        setAppId(project.appId)
        setIsCompanyOwner(false)
        setVersion(project.version)
        const resolvedDescription =
            project.description.trim() || t.defaultDescription
        setDescription(resolvedDescription)
        setIcon(project.icon)
        setIconSource(project.iconSource)
        setIconRadius(project.iconRadius)
        setIconTransform(desktop.iconTransform)
        setKeepWindow(nextKeepWindow)
        setSingleton(nextSingleton)
        setDevtools(nextDevtools)
        setDisableContextMenu(nextDisableContextMenu)
        setBasicAuth(nextBasicAuth)
        setAllowCors(nextAllowCors)
        setBootAutoStart(nextBootAutoStart)
        setTauriApi(nextTauriApi)
        setTray(nextTray)
        setNotificationApi(nextNotificationApi)
        setFileDownload(nextFileDownload)
        setDownloadToast(nextDownloadToast)
        setDownloadNotify(nextDownloadNotify)
        setSafeArea(nextSafeArea)
        setOrientation(nextOrientation)
        setSplashImage(nextSplashImage)
        setSplashDurationMs(nextSplashDurationMs)
        setSplashClickUrl(nextSplashClickUrl)
        setWebclip(nextWebclip)
        setInjectJs(project.injectJs)
        setWindowMode(nextWindowMode)
        setWindowWidth(win.width)
        setWindowHeight(win.height)
        setWindowConfig(win)
        setUserAgent(project.userAgent)
        setProxyUrl(project.proxyUrl)
        setAdditionalBrowserArgs(desktop.additionalBrowserArgs)
        setExternalOpenRegex(desktop.externalOpenRegex ?? '')

        lastSavedSnapshotRef.current = buildFormSnapshot({
            showName: project.showName,
            url: project.url,
            htmlDir: project.htmlDir,
            htmlEntry: project.htmlEntry,
            appId: project.appId,
            version: project.version,
            description: resolvedDescription,
            keepWindow: nextKeepWindow,
            singleton: nextSingleton,
            devtools: nextDevtools,
            disableContextMenu: nextDisableContextMenu,
            basicAuth: nextBasicAuth,
            allowCors: nextAllowCors,
            bootAutoStart: nextBootAutoStart,
            tauriApi: nextTauriApi,
            tray: nextTray,
            notificationApi: nextNotificationApi,
            fileDownload: nextFileDownload,
            downloadToast: nextDownloadToast,
            downloadNotify: nextDownloadNotify,
            windowMode: nextWindowMode,
            windowWidth: win.width,
            windowHeight: win.height,
            windowConfig: win,
            userAgent: project.userAgent,
            proxyUrl: project.proxyUrl,
            additionalBrowserArgs: desktop.additionalBrowserArgs,
            externalOpenRegex: desktop.externalOpenRegex ?? '',
            icon: project.icon,
            iconSource: project.iconSource,
            iconRadius: project.iconRadius,
            iconTransform: desktop.iconTransform,
            safeArea: nextSafeArea,
            orientation: nextOrientation,
            splashImage: nextSplashImage,
            splashDurationMs: nextSplashDurationMs,
            splashClickUrl: nextSplashClickUrl,
            webclip: nextWebclip,
            injectJs: project.injectJs,
        })

        const timer = window.setTimeout(() => {
            skipAutoSaveRef.current = false
        }, 0)
        return () => clearTimeout(timer)
    }, [id, project, detailStatus, t.defaultDescription])

    useEffect(() => {
        const htmlLang =
            locale === 'zh-TW'
                ? 'zh-Hant'
                : locale === 'zh-CN'
                ? 'zh-CN'
                : locale
        document.documentElement.lang = htmlLang
    }, [locale])

    useEffect(() => {
        return () => {
            document.documentElement.lang = 'zh-CN'
        }
    }, [])

    useEffect(() => {
        const folder = htmlDir.trim()
        if (!folder) {
            setHtmlEntries([])
            setHtmlEntry('')
            return
        }
        if (!isTauriDesktop) return
        let cancelled = false
        void htmlDirListEntries(folder)
            .then((entries) => {
                if (cancelled) return
                if (entries.length === 0) {
                    setHtmlEntries([])
                    setHtmlEntry('')
                    setErrors((prev) => ({
                        ...prev,
                        url: t.htmlPreviewNoHtml,
                    }))
                    return
                }
                setHtmlEntries(entries)
                setHtmlEntry((prev) =>
                    pickDefaultHtmlEntry(
                        entries.map((item) => item.name),
                        prev,
                    ),
                )
                setErrors((prev) =>
                    prev.url ? { ...prev, url: undefined } : prev,
                )
            })
            .catch((err) => {
                if (cancelled) return
                setHtmlEntries([])
                const code = htmlPreviewErrorCode(err)
                setErrors((prev) => ({
                    ...prev,
                    url:
                        code === 'html_preview_folder_missing'
                            ? t.htmlPreviewFolderMissing
                            : t.htmlPreviewNoHtml,
                }))
            })
        return () => {
            cancelled = true
        }
    }, [htmlDir, isTauriDesktop, t.htmlPreviewFolderMissing, t.htmlPreviewNoHtml])

    function handleMobileClick() {
        // Concurrent opens race on the shared `preview` window label.
        if (previewOpeningRef.current) return
        if (!ensureRequiredConfig()) return
        previewOpeningRef.current = true
        void (async () => {
            try {
                const folder = htmlDir.trim()
                let previewUrl = url
                let previewGeneration: number | undefined
                if (folder) {
                    const started = await htmlPreviewStart(folder, htmlEntry)
                    previewUrl = started.url
                    previewGeneration = started.generation
                }
                await openPreviewWindow({
                    title: showName,
                    url: previewUrl,
                    width: windowWidth,
                    height: windowHeight,
                    icon,
                    appId: id,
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
                    window: {
                        ...windowConfig,
                        width: windowWidth,
                        height: windowHeight,
                    },
                    onClosed:
                        previewGeneration !== undefined
                            ? () => {
                                  void htmlPreviewStop(previewGeneration)
                              }
                            : undefined,
                })
            } catch (err) {
                const code = htmlPreviewErrorCode(err)
                const message =
                    code === 'html_preview_folder_missing'
                        ? t.htmlPreviewFolderMissing
                        : code === 'html_preview_no_html' ||
                            code === 'html_preview_index_missing'
                          ? t.htmlPreviewNoHtml
                          : code === 'html_preview_entry_invalid'
                            ? t.htmlPreviewEntryInvalid
                            : code === 'html_preview_start_failed'
                              ? t.htmlPreviewStartFailed
                              : code === 'invalid preview url'
                                ? t.websiteUrlInvalid
                                : code || t.websiteUrlInvalid
                setDeleteAlert({ open: true, message })
            } finally {
                previewOpeningRef.current = false
            }
        })()
    }

    function handleDeleteProject() {
        setDeleteConfirmOpen(true)
    }

    async function confirmDeleteProject() {
        if (!id) {
            setDeleteConfirmOpen(false)
            setDeleteAlert({ open: true, message: t.deleteProjectFailed })
            return
        }

        try {
            setIsDeleting(true)
            // Button loading only — no GlobalLoading overlay.
            await deleteProjectApi(id, { silent: true })
            usePackHistoryStore.getState().clearProject(id)
            setDeleteConfirmOpen(false)
            router.replace('/')
        } catch (err) {
            setIsDeleting(false)
            setDeleteConfirmOpen(false)
            setDeleteAlert({
                open: true,
                message:
                    err instanceof ProjectApiError
                        ? err.message
                        : t.deleteProjectFailed,
            })
        }
    }

    function handleMoreMenuSelect(action: MoreMenuAction) {
        switch (action) {
            case 'desktop-config':
                setActiveSection('basic')
                break
            case 'desktop-settings':
                setActiveSection('desktop-settings')
                break
            case 'phone-config':
                setActiveSection('phone-config')
                break
            case 'unsigned-config':
                setActiveSection('unsigned-config')
                break
            case 'script-editor':
                setActiveSection('script-editor')
                break
            case 'startup-config':
                setActiveSection('startup-config')
                break
            case 'release-history':
                setActiveSection('release-history')
                break
            case 'faq':
                setActiveSection('faq')
                break
            case 'capability-demo':
                setActiveSection('capability-demo')
                break
            case 'delete-project':
                handleDeleteProject()
                break
        }
    }

    function getSectionTitle() {
        switch (activeSection) {
            case 'desktop-settings':
                return t.desktopSettingsTab
            case 'phone-config':
                return t.phoneConfigTab
            case 'unsigned-config':
                return t.phoneWebClipTitle
            case 'script-editor':
                return t.scriptEditorTab
            case 'startup-config':
                return t.startupConfigTab
            case 'release-history':
                return t.releaseHistory
            case 'faq':
                return t.faq
            case 'capability-demo':
                return t.capabilityDemo
            case 'mobile':
                return t.mobileTab
            case 'basic':
            default:
                return t.desktopConfigTab
        }
    }

    function getSectionPlaceholder() {
        switch (activeSection) {
            case 'mobile':
                return t.mobileSectionPlaceholder
            case 'desktop-settings':
                return t.desktopSettingsTab
            case 'phone-config':
                return t.phoneConfigTab
            case 'unsigned-config':
                return t.phoneWebClipTitle
            case 'script-editor':
                return t.scriptEditorTab
            case 'startup-config':
                return t.startupConfigTab
            case 'faq':
                return t.faqPlaceholder
            case 'capability-demo':
                return t.capabilityDemoPlaceholder
            default:
                return ''
        }
    }

    function validate() {
        const next = collectRequiredConfigErrors(
            { showName, url, htmlDir, appId, version },
            t
        )
        setErrors(next)
        return Object.keys(next).length === 0
    }

    /** Blocks preview / publish when required config fields are missing. */
    function ensureRequiredConfig(): boolean {
        if (!validate()) {
            setActiveSection('basic')
            return false
        }
        if (!isValidExternalOpenRegex(externalOpenRegex)) {
            setSaveStatus('error')
            setSaveError(t.externalOpenRegexInvalid)
            setActiveSection('desktop-settings')
            return false
        }
        return true
    }

    async function handleIconChange(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0]
        if (!file) return
        if (!file.type.startsWith('image/')) return
        const dataUrl = await readImageAsDataUrl(file)
        setEditorSource(dataUrl)
        setIconEditorOpen(true)
        e.target.value = ''
    }

    function handleWindowModeChange(mode: WindowMode) {
        setWindowMode(mode)
        if (mode === 'custom') return
        const preset = WINDOW_SIZE_PRESETS[mode]
        setWindowWidth(preset.width)
        setWindowHeight(preset.height)
    }

    function handleWindowSizeSwap() {
        setWindowWidth(windowHeight)
        setWindowHeight(windowWidth)
        setWindowMode('custom')
    }

    function handleWindowWidthChange(value: number) {
        setWindowWidth(value)
        setWindowMode('custom')
    }

    function handleWindowHeightChange(value: number) {
        setWindowHeight(value)
        setWindowMode('custom')
    }

    function handleIconEditorConfirm(result: {
        icon: string
        iconSource: string
        iconBorderRadius: number
        iconTransform: IconTransform
    }) {
        setIcon(result.icon)
        setIconSource(result.iconSource)
        setIconRadius(result.iconBorderRadius)
        setIconTransform(result.iconTransform)
        setIconEditorOpen(false)
        setEditorSource('')
    }

    function handleIconEditorClose() {
        setIconEditorOpen(false)
        setEditorSource('')
    }

    function handleIconRemove() {
        setIcon('')
        setIconSource('')
        setIconRadius(DEFAULT_ICON_BORDER_RADIUS)
        setIconTransform(getDefaultIconTransform())
    }

    async function handlePickHtmlFolder() {
        const selected = await pickLocalDirectory(t.htmlFolderTitle)
        if (!selected) return
        setHtmlDir(selected)
        if (errors.url) {
            setErrors((prev) => ({
                ...prev,
                url: undefined,
            }))
        }
    }

    function handleClearHtmlFolder() {
        setHtmlDir('')
        setHtmlEntry('')
        setHtmlEntries([])
        setUrl('')
        if (errors.url) {
            setErrors((prev) => ({
                ...prev,
                url: undefined,
            }))
        }
    }

    function handlePublish() {
        if (!project) return
        if (!ensureRequiredConfig()) return
        setPublishError('')
        setPublishMode(activeSection === 'mobile' ? 'mobile' : 'desktop')
        setPublishDialogOpen(true)
    }

    async function handlePublishConfirm(values: PublishFormValues) {
        if (!project) return
        if (!ensureRequiredConfig()) {
            setPublishDialogOpen(false)
            return
        }
        setPublishing(true)
        setPublishError('')
        try {
            const trimmedName = showName.trim()
            const trimmedUrl = url.trim()
            const trimmedAppId = appId.trim()
            const trimmedVersion = version.trim()
            if (htmlDir.trim() && publishMode === 'mobile') {
                setPublishError(t.htmlPackNeedLocal)
                return
            }
            const localPlatform = values.platforms[0]
            const isLocalAndroid =
                publishMode === 'desktop' &&
                values.method === PUBLISH_METHOD_LOCAL &&
                localPlatform === PUBLISH_PLATFORM_ANDROID
            const isLocalIos =
                publishMode === 'desktop' &&
                values.method === PUBLISH_METHOD_LOCAL &&
                localPlatform === PUBLISH_PLATFORM_IOS
            const isLocalWebclip =
                publishMode === 'desktop' &&
                values.method === PUBLISH_METHOD_LOCAL &&
                localPlatform === PUBLISH_PLATFORM_IOSCLIP
            const isLocalMacos =
                publishMode === 'desktop' &&
                values.method === PUBLISH_METHOD_LOCAL &&
                localPlatform === PUBLISH_PLATFORM_MACOS
            const isLocalWindows =
                publishMode === 'desktop' &&
                values.method === PUBLISH_METHOD_LOCAL &&
                localPlatform === PUBLISH_PLATFORM_WINDOWS

            if (values.method === PUBLISH_METHOD_LOCAL) {
                if (
                    !isLocalAndroid &&
                    !isLocalIos &&
                    !isLocalWebclip &&
                    !isLocalMacos &&
                    !isLocalWindows
                ) {
                    setPublishError(t.publishComingSoon)
                    return
                }

                if (
                    localPlatform &&
                    !isPublishPlatformPackEnabled(packEnabled, localPlatform)
                ) {
                    setPublishError(t.publishComingSoon)
                    return
                }

                const trimmedHtmlDir = htmlDir.trim()
                if (trimmedHtmlDir && isLocalWebclip) {
                    setPublishError(t.htmlPackDesktopOnly)
                    return
                }

                const packedSplashImage = splashImage.trim()
                    ? await resolveIconUrl(splashImage, project.id, 'splash')
                    : ''
                const packProject = buildLocalPackProject({
                    id: project.id,
                    name: trimmedName,
                    url: trimmedUrl,
                    packageId: trimmedAppId,
                    version: trimmedVersion,
                    description: values.description.trim() || description,
                    icon: pickPackIconSource(icon, iconSource),
                    debug: project.debug,
                    windowPersist: keepWindow,
                    singleton,
                    htmlDir: trimmedHtmlDir,
                    htmlEntry: htmlEntry.trim(),
                    createdAt: project.createdAt,
                    safeArea,
                    orientation,
                    splashImage: packedSplashImage,
                    splashDurationMs,
                    splashClickUrl,
                    webclip,
                    injectJs,
                    devtools,
                    disableContextMenu,
                    basicAuth,
                    allowCors,
                    bootAutoStart,
                    tauriApi,
                    tray,
                    notificationApi,
                    fileDownload,
                    downloadToast,
                    downloadNotify,
                    externalOpenRegex,
                    windowWidth,
                    windowHeight,
                    window: windowConfig,
                })

                const packStore = usePackStore.getState()
                const loadingStore = useLoadingStore.getState()
                packStore.reset()
                packStore.setPacking(true)
                loadingStore.start('packing')

                const unlisten = await listenPackProgress((progress) => {
                    usePackStore
                        .getState()
                        .setProgress(progress.message, progress.percent)
                })

                try {
                    await templateEnsure()
                    const result = isLocalWebclip
                        ? await packWebclip(packProject)
                        : isLocalWindows
                        ? await packWindows(packProject)
                        : isLocalIos
                        ? await packIos(packProject)
                        : isLocalMacos
                        ? await packMacos(packProject)
                        : await packAndroid(packProject)
                    packStore.setSuccess(result.outputPath, result.fileName)
                    usePackHistoryStore.getState().addLocalPack({
                        projectId: project.id,
                        fileName: result.fileName,
                        outputPath: result.outputPath,
                        sizeBytes: result.sizeBytes,
                        appType: localPackAppType(localPlatform ?? ''),
                        version: trimmedVersion,
                    })

                    setSplashImage(packedSplashImage)
                    updateProject(
                        id,
                        asAppConfigPatch({
                            showName: trimmedName,
                            url: trimmedUrl,
                            appId: trimmedAppId,
                            version: trimmedVersion,
                            description: packProject.description,
                            iconSource,
                            iconRadius,
                            userAgent: userAgent.trim(),
                            proxyUrl: proxyUrl.trim(),
                            window: {
                                ...windowConfig,
                                width: windowWidth,
                                height: windowHeight,
                                title: trimmedName,
                            },
                            desktop: {
                                keepWindow,
                                singleton,
                                disableContextMenu,
                                basicAuth,
                                allowCors,
                                tauriApi,
                                tray,
                                notificationApi,
                                fileDownload,
                                downloadToast,
                                downloadNotify,
                                windowMode,
                                additionalBrowserArgs,
                                externalOpenRegex,
                                iconTransform,
                            },
                            mobile: {
                                safeArea,
                                orientation,
                                bootAutoStart,
                            },
                            launch: {
                                splashImage: packedSplashImage,
                                splashDurationMs: normalizeSplashDurationMs(
                                    splashDurationMs,
                                ),
                                splashClickUrl: splashClickUrl.trim(),
                            },
                            webclip,
                            injectJs,
                        })
                    )
                    setPublishDialogOpen(false)
                    await revealPath(result.outputPath)
                    const successTemplate = isLocalWebclip
                        ? t.packWebclipSuccess
                        : isLocalWindows
                        ? t.packWindowsSuccess
                        : isLocalIos
                        ? t.packIosSuccess
                        : isLocalMacos
                        ? t.packMacosSuccess
                        : t.packAndroidSuccess
                    setDeleteAlert({
                        open: true,
                        message: successTemplate.replace(
                            '{fileName}',
                            result.fileName
                        ),
                    })
                } finally {
                    unlisten()
                    loadingStore.stop()
                    if (usePackStore.getState().packing) {
                        usePackStore.getState().setPacking(false)
                    }
                }
                return
            }

            // Cloud / Electron build tasks still expect a numeric pro_id.
            const projectId = Number(id)
            if (!Number.isFinite(projectId) || projectId <= 0) {
                setPublishError(t.publishFailed)
                return
            }
            if (!authUser?.id) {
                setPublishError(t.publishFailed)
                return
            }

            const configInternalName =
                project.name || project.showName || trimmedName
            const { icon: iconUrl, iconSource: nextIconSource } =
                await resolveIconPair(icon, iconSource, project.id)
            const nextSplashImage = splashImage.trim()
                ? await resolveIconUrl(splashImage, project.id, 'splash')
                : ''
            const nextSplashDurationMs = normalizeSplashDurationMs(splashDurationMs)
            const nextSplashClickUrl = splashClickUrl.trim()
            const formConfig = normalizeAppConfig({
                ...project,
                name: configInternalName,
                showName: trimmedName,
                appId: trimmedAppId,
                url: trimmedUrl,
                version: trimmedVersion,
                icon: iconUrl,
                iconSource: nextIconSource,
                iconRadius,
                userAgent: userAgent.trim(),
                proxyUrl: proxyUrl.trim(),
                window: {
                    ...windowConfig,
                    width: windowWidth,
                    height: windowHeight,
                    title: trimmedName,
                },
                desktop: {
                    ...project.desktop,
                    iconTransform,
                    keepWindow,
                    singleton,
                    disableContextMenu,
                    basicAuth,
                    allowCors,
                    tauriApi,
                    tray,
                    notificationApi,
                    fileDownload,
                    downloadToast,
                    downloadNotify,
                    windowMode,
                    additionalBrowserArgs,
                    externalOpenRegex,
                },
                mobile: {
                    ...project.mobile,
                    safeArea,
                    orientation,
                    bootAutoStart,
                },
                launch: {
                    ...project.launch,
                    splashImage: nextSplashImage,
                    splashDurationMs: nextSplashDurationMs,
                    splashClickUrl: nextSplashClickUrl,
                },
                webclip,
                injectJs,
            })

            if (publishMode === 'mobile') {
                const mobilePlatform = values.platforms[0]
                if (
                    mobilePlatform &&
                    !isPublishPlatformPackEnabled(packEnabled, mobilePlatform)
                ) {
                    setPublishError(t.publishComingSoon)
                    return
                }
                const nextConfig = applyMobilePublishToAppConfig(
                    formConfig,
                    values
                )
                const payload = buildMobilePublishTaskPayload({
                    pro_id: projectId,
                    name: nextConfig.name,
                    show_name: trimmedName,
                    app_id: trimmedAppId,
                    version: trimmedVersion,
                    description: values.description.trim(),
                    url: trimmedUrl,
                    icon: iconUrl,
                    platforms: values.platforms,
                    config: nextConfig,
                })
                await createBuildTask(payload)
                updateProject(
                    id,
                    asAppConfigPatch({
                        showName: trimmedName,
                        url: trimmedUrl,
                        appId: trimmedAppId,
                        version: trimmedVersion,
                        icon: iconUrl,
                        description: nextConfig.description,
                        iconSource: nextIconSource,
                        iconRadius,
                        userAgent: userAgent.trim(),
                        proxyUrl: proxyUrl.trim(),
                        window: {
                            ...windowConfig,
                            width: windowWidth,
                            height: windowHeight,
                            title: trimmedName,
                        },
                        desktop: {
                            iconTransform,
                            keepWindow,
                            singleton,
                            disableContextMenu,
                            basicAuth,
                            allowCors,
                            tauriApi,
                            tray,
                            notificationApi,
                            fileDownload,
                            downloadToast,
                            downloadNotify,
                            windowMode,
                            additionalBrowserArgs,
                            externalOpenRegex,
                        },
                        mobile: {
                            safeArea,
                            orientation,
                            bootAutoStart,
                        },
                        launch: {
                            splashImage: nextSplashImage,
                            splashDurationMs: nextSplashDurationMs,
                            splashClickUrl: nextSplashClickUrl,
                        },
                        webclip,
                        injectJs,
                    })
                )
            } else {
                const nextConfig = applyPublishToAppConfig(formConfig, values)
                const payload = buildPublishTaskPayload({
                    pro_id: projectId,
                    name: nextConfig.name,
                    show_name: trimmedName,
                    app_id: trimmedAppId,
                    version: trimmedVersion,
                    description: values.description.trim(),
                    url: trimmedUrl,
                    icon: iconUrl,
                    publish: values.method,
                    platforms: values.platforms,
                    config: nextConfig,
                })
                await createBuildTask(payload)
                updateProject(
                    id,
                    asAppConfigPatch({
                        showName: trimmedName,
                        url: trimmedUrl,
                        appId: trimmedAppId,
                        version: trimmedVersion,
                        icon: iconUrl,
                        description: nextConfig.description,
                        iconSource: nextIconSource,
                        iconRadius,
                        userAgent: userAgent.trim(),
                        proxyUrl: proxyUrl.trim(),
                        window: {
                            ...windowConfig,
                            width: windowWidth,
                            height: windowHeight,
                            title: trimmedName,
                        },
                        desktop: {
                            iconTransform,
                            keepWindow,
                            singleton,
                            disableContextMenu,
                            basicAuth,
                            allowCors,
                            tauriApi,
                            tray,
                            notificationApi,
                            fileDownload,
                            downloadToast,
                            downloadNotify,
                            windowMode,
                            additionalBrowserArgs,
                            externalOpenRegex,
                        },
                        mobile: {
                            safeArea,
                            orientation,
                            bootAutoStart,
                        },
                        launch: {
                            splashImage: nextSplashImage,
                            splashDurationMs: nextSplashDurationMs,
                            splashClickUrl: nextSplashClickUrl,
                        },
                        webclip,
                        injectJs,
                    })
                )
            }
            if (iconUrl || nextIconSource) {
                setIcon(iconUrl)
                setIconSource(nextIconSource)
            }
            setSplashImage(nextSplashImage)
            setSplashDurationMs(nextSplashDurationMs)
            setSplashClickUrl(nextSplashClickUrl)
            setPublishDialogOpen(false)
        } catch (err) {
            setPublishError(
                err instanceof PackApiError ||
                    err instanceof BuildTaskApiError ||
                    err instanceof FileApiError
                    ? err.message
                    : t.publishFailed
            )
        } finally {
            setPublishing(false)
        }
    }

    async function saveProject(options?: {
        force?: boolean
    }): Promise<boolean> {
        const form = formValuesRef.current
        if (!form.project) return false
        if (!options?.force && skipAutoSaveRef.current) return false

        const snapshot = buildFormSnapshot(form)
        if (snapshot === lastSavedSnapshotRef.current) return true

        const nextErrors: Partial<Record<FormFields, string>> = {}
        if (!form.showName.trim()) nextErrors.showName = t.appNameRequired
        if (!form.appId.trim()) nextErrors.appId = t.appIdRequired
        const trimmedUrl = form.url.trim()
        const trimmedHtmlDir = form.htmlDir.trim()
        if (!trimmedHtmlDir && trimmedUrl && !isValidUrl(trimmedUrl)) {
            nextErrors.url = t.websiteUrlInvalid
        }
        const trimmedVersion = form.version.trim()
        if (trimmedVersion && !versionPattern.test(trimmedVersion)) {
            nextErrors.version = t.versionInvalid
        }
        setErrors(nextErrors)
        if (Object.keys(nextErrors).length > 0) return false
        if (!isValidExternalOpenRegex(form.externalOpenRegex)) {
            setSaveStatus('error')
            setSaveError(t.externalOpenRegexInvalid)
            setActiveSection('desktop-settings')
            return false
        }

        if (!id) {
            setSaveStatus('error')
            setSaveError(t.saveFailed)
            return false
        }

        const trimmedName = form.showName.trim()

        if (savingRef.current) {
            // Coalesce: after the in-flight save finishes, React state + autosave
            // effect will re-check dirtiness. Do not chain with a stale formValuesRef.
            pendingSaveRef.current = true
            return true
        }

        savingRef.current = true
        setSaveStatus('idle')
        setSaveError('')

        try {
            const { icon: iconUrl, iconSource: nextIconSource } =
                await resolveIconPair(form.icon, form.iconSource, id)
            const nextSplashImage = form.splashImage.trim()
                ? await resolveIconUrl(form.splashImage, id, 'splash')
                : ''
            const nextSplashDurationMs = normalizeSplashDurationMs(
                form.splashDurationMs,
            )
            const nextSplashClickUrl = form.splashClickUrl.trim()
            const trimmedAppId = form.appId.trim()
            const nextVersion = form.version.trim() || '1.0.0'
            const trimmedDescription = form.description.trim()
            const desktopPatch = {
                iconTransform: form.iconTransform,
                keepWindow: form.keepWindow,
                singleton: form.singleton,
                disableContextMenu: form.disableContextMenu,
                basicAuth: form.basicAuth,
                allowCors: form.allowCors,
                tauriApi: form.tauriApi,
                tray: form.tray,
                notificationApi: form.notificationApi,
                fileDownload: form.fileDownload,
                downloadToast: form.downloadToast,
                downloadNotify: form.downloadNotify,
                windowMode: form.windowMode,
                additionalBrowserArgs: form.additionalBrowserArgs.trim(),
                externalOpenRegex: form.externalOpenRegex.trim(),
            }
            // Autosave is silent (no GlobalLoading / no inline status).
            await updateProjectApi(
                {
                    id,
                    ...asAppConfigPatch({
                        showName: trimmedName,
                        appId: trimmedAppId,
                        version: nextVersion,
                        description: trimmedDescription,
                        url: trimmedHtmlDir ? '' : trimmedUrl,
                        sourceType: trimmedHtmlDir ? 'html' : 'url',
                        htmlDir: trimmedHtmlDir,
                        htmlEntry: trimmedHtmlDir
                            ? form.htmlEntry.trim()
                            : '',
                        icon: iconUrl,
                        iconSource: nextIconSource,
                        iconRadius: form.iconRadius,
                        userAgent: form.userAgent.trim(),
                        proxyUrl: form.proxyUrl.trim(),
                        devtools: form.devtools,
                        window: {
                            ...form.windowConfig,
                            width: form.windowWidth,
                            height: form.windowHeight,
                            title: trimmedName,
                        },
                        desktop: desktopPatch,
                        mobile: {
                            safeArea: form.safeArea,
                            orientation: form.orientation,
                            bootAutoStart: form.bootAutoStart,
                        },
                        launch: {
                            splashImage: nextSplashImage,
                            splashDurationMs: nextSplashDurationMs,
                            splashClickUrl: nextSplashClickUrl,
                        },
                        webclip: form.webclip,
                        injectJs: form.injectJs,
                    }),
                },
                { silent: true },
            )
            // Prefer cloud `/files/...` URL written by updateProjectApi when logged in.
            const savedProject = useProjectStore.getState().getProjectById(id)
            const savedIcon = savedProject?.icon || iconUrl
            const savedSplashImage =
                savedProject?.launch.splashImage || nextSplashImage
            const savedSnapshotInput: FormSnapshotInput = {
                showName: trimmedName,
                url: trimmedUrl,
                htmlDir: trimmedHtmlDir,
                htmlEntry: trimmedHtmlDir ? form.htmlEntry.trim() : '',
                appId: trimmedAppId,
                version: nextVersion,
                description: trimmedDescription,
                keepWindow: form.keepWindow,
                singleton: form.singleton,
                devtools: form.devtools,
                disableContextMenu: form.disableContextMenu,
                basicAuth: form.basicAuth,
                allowCors: form.allowCors,
                bootAutoStart: form.bootAutoStart,
                tauriApi: form.tauriApi,
                tray: form.tray,
                notificationApi: form.notificationApi,
                fileDownload: form.fileDownload,
                downloadToast: form.downloadToast,
                downloadNotify: form.downloadNotify,
                windowMode: form.windowMode,
                windowWidth: form.windowWidth,
                windowHeight: form.windowHeight,
                windowConfig: form.windowConfig,
                userAgent: form.userAgent,
                proxyUrl: form.proxyUrl,
                additionalBrowserArgs: form.additionalBrowserArgs,
                externalOpenRegex: form.externalOpenRegex,
                icon: savedIcon,
                iconSource: nextIconSource,
                iconRadius: form.iconRadius,
                iconTransform: form.iconTransform,
                safeArea: form.safeArea,
                orientation: form.orientation,
                splashImage: savedSplashImage,
                splashDurationMs: nextSplashDurationMs,
                splashClickUrl: nextSplashClickUrl,
                webclip: form.webclip,
                injectJs: form.injectJs,
            }
            // Keep ref in sync before paint so coalesced/follow-up saves see CDN icon.
            formValuesRef.current = {
                ...formValuesRef.current,
                icon: savedIcon,
                iconSource: nextIconSource,
                splashImage: savedSplashImage,
                splashDurationMs: nextSplashDurationMs,
                splashClickUrl: nextSplashClickUrl,
            }
            setIcon(savedIcon)
            setIconSource(nextIconSource)
            setSplashImage(savedSplashImage)
            setSplashDurationMs(nextSplashDurationMs)
            setSplashClickUrl(nextSplashClickUrl)
            lastSavedSnapshotRef.current = buildFormSnapshot(savedSnapshotInput)
            return true
        } catch (err) {
            setSaveStatus('error')
            setSaveError(
                err instanceof ProjectApiError || err instanceof FileApiError
                    ? err.message
                    : t.saveFailed
            )
            return false
        } finally {
            savingRef.current = false
            // Drop coalesced flag; if the form is still dirty after setState,
            // the autosave effect schedules a single follow-up (no double overlay).
            pendingSaveRef.current = false
        }
    }

    useEffect(() => {
        function onKeyDown(e: KeyboardEvent) {
            if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return
            if (e.defaultPrevented) return
            e.preventDefault()
            void (async () => {
                const ok = await saveProject({ force: true })
                if (ok) {
                    setSaveToastOpen(false)
                    // Remount timer when pressing save repeatedly.
                    requestAnimationFrame(() => setSaveToastOpen(true))
                }
            })()
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
        // saveProject closes over latest formValuesRef / locale strings.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        t.saveSuccess,
        t.saveFailed,
        t.appNameRequired,
        t.appIdRequired,
        t.websiteUrlInvalid,
        t.versionInvalid,
        id,
    ])

    useEffect(() => {
        if (!project || detailStatus !== 'ready' || skipAutoSaveRef.current) {
            return
        }

        const snapshot = buildFormSnapshot({
            showName,
            url,
            htmlDir,
            htmlEntry,
            appId,
            version,
            description,
            keepWindow,
            singleton,
            devtools,
            disableContextMenu,
            basicAuth,
            allowCors,
            bootAutoStart,
            tauriApi,
            tray,
            notificationApi,
            fileDownload,
            downloadToast,
            downloadNotify,
            windowMode,
            windowWidth,
            windowHeight,
            windowConfig,
            userAgent,
            proxyUrl,
            additionalBrowserArgs,
            externalOpenRegex,
            icon,
            iconSource,
            iconRadius,
            iconTransform,
            safeArea,
            orientation,
            splashImage,
            splashDurationMs,
            splashClickUrl,
            webclip,
            injectJs,
        })
        if (snapshot === lastSavedSnapshotRef.current) return

        const timer = window.setTimeout(() => {
            void saveProject()
        }, AUTO_SAVE_DELAY_MS)
        return () => clearTimeout(timer)
        // Intentionally omit `project`: store upserts during save must not
        // re-trigger autosave (that caused a second upload / "保存中…").
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        showName,
        url,
        htmlDir,
        htmlEntry,
        appId,
        version,
        description,
        keepWindow,
        singleton,
        devtools,
        disableContextMenu,
        basicAuth,
        allowCors,
        bootAutoStart,
        tauriApi,
        tray,
        notificationApi,
        fileDownload,
        downloadToast,
        downloadNotify,
        windowMode,
        windowWidth,
        windowHeight,
        windowConfig,
        userAgent,
        proxyUrl,
        additionalBrowserArgs,
        externalOpenRegex,
        icon,
        iconSource,
        iconRadius,
        iconTransform,
        safeArea,
        orientation,
        splashImage,
        splashDurationMs,
        splashClickUrl,
        webclip,
        injectJs,
        detailStatus,
    ])

    if (!hydrated || detailStatus === 'loading') {
        return (
            <PageShell>
                <p className="py-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
                    {t.loadingDetail}
                </p>
            </PageShell>
        )
    }

    if (detailStatus === 'not-found') {
        return (
            <PageShell>
                <div className="flex flex-col items-center gap-4 py-12">
                    <p className="text-center text-sm text-zinc-600 dark:text-zinc-400">
                        {t.notFound}
                    </p>
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1 text-sm font-medium text-zinc-900 underline-offset-4 hover:underline dark:text-zinc-100"
                    >
                        <svg
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.25"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden
                        >
                            <path d="M15 6 9 12l6 6" />
                        </svg>
                        {t.backToHome}
                    </Link>
                </div>
            </PageShell>
        )
    }

    if (detailStatus === 'error') {
        return (
            <PageShell>
                <div className="flex flex-col items-center gap-4 py-12">
                    <p
                        className="text-center text-sm text-red-600 dark:text-red-400"
                        role="alert"
                    >
                        {detailError || t.loadDetailFailed}
                    </p>
                    <button
                        type="button"
                        className="rounded-xl border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        onClick={() => void loadProjectDetail()}
                    >
                        {homeT.retry}
                    </button>
                </div>
            </PageShell>
        )
    }

    if (!project) {
        // While deleting, keep the confirm dialog so only the button shows loading.
        if (isDeleting || deleteConfirmOpen) {
            return (
                <PageShell>
                    <MessageDialog
                        open={deleteConfirmOpen || isDeleting}
                        title={t.deleteProject}
                        message={t.deleteProjectConfirm}
                        cancelLabel={homeT.cancel}
                        confirmLabel={
                            isDeleting ? homeT.deleting : homeT.confirm
                        }
                        confirmDanger
                        loading={isDeleting}
                        onClose={() => {
                            if (isDeleting) return
                            setDeleteConfirmOpen(false)
                        }}
                        onConfirm={() => void confirmDeleteProject()}
                    />
                </PageShell>
            )
        }
        return <PageShell />
    }

    return (
        <PageShell>
            <ToastMessage
                open={saveToastOpen}
                message={t.saveSuccess}
                onClose={closeSaveToast}
            />
            <AppDetailHeader
                title={getSectionTitle()}
                activeSection={activeSection}
                mobileAriaLabel={t.preview}
                moreMenuLabels={{
                    publish: t.publish,
                    desktopConfig: t.desktopConfigTab,
                    desktopSettings: t.desktopSettingsTab,
                    phoneConfig: t.phoneConfigTab,
                    unsignedConfig: t.phoneWebClipTitle,
                    startupConfig: t.startupConfigTab,
                    scriptEditor: t.scriptEditorTab,
                    releaseHistory: t.releaseHistory,
                    deleteProject: t.deleteProject,
                    faq: t.faq,
                    capabilityDemo: t.capabilityDemo,
                    triggerAria: t.configMenuAria,
                }}
                menuAria={t.menuAria}
                onMobileClick={handleMobileClick}
                onPublishClick={handlePublish}
                onMoreMenuSelect={handleMoreMenuSelect}
                onTitleClick={() => setActiveSection('basic')}
                subtitle={
                    <>
                        <Link
                            href="/"
                            className="inline-flex items-center gap-1 font-medium text-zinc-700 transition-colors hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
                        >
                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.25"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden
                            >
                                <path d="M15 6 9 12l6 6" />
                            </svg>
                            {t.backToHome}
                        </Link>
                        <span aria-hidden className="text-zinc-400 dark:text-zinc-500">
                            |
                        </span>
                        <span>{t.headerHint}</span>
                        <a
                            href="https://pacbao.com/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
                            aria-label={t.docsAria}
                        >
                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.75"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden
                            >
                                <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
                                <path d="M14 2v4a2 2 0 0 0 2 2h4" />
                                <path d="M10 9H8" />
                                <path d="M16 13H8" />
                                <path d="M16 17H8" />
                            </svg>
                        </a>
                    </>
                }
            />

            <section className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto pb-1 px-1 overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {activeSection === 'basic' || activeSection === 'mobile' ? (
                    <form
                        className="flex w-full flex-col gap-5"
                        onSubmit={(e) => e.preventDefault()}
                        noValidate
                    >
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            <div className="flex flex-col gap-2">
                                <label
                                    htmlFor="app-name"
                                    className={formLabelClass}
                                >
                                    {t.appNameLabel}
                                    <span
                                        className="ml-0.5 text-red-500"
                                        aria-hidden
                                    >
                                        *
                                    </span>
                                </label>
                                <div className={formInputShellClass}>
                                    <input
                                        id="app-name"
                                        type="text"
                                        value={showName}
                                        onChange={(e) => {
                                            setShowName(e.target.value)
                                            if (errors.showName) {
                                                setErrors((prev) => ({
                                                    ...prev,
                                                    showName: undefined,
                                                }))
                                            }
                                        }}
                                        aria-invalid={Boolean(errors.showName)}
                                        className={formInputInnerClass}
                                        placeholder={t.appNamePlaceholder}
                                        autoComplete="off"
                                    />
                                    <button
                                        type="button"
                                        className={formInputSuffixButtonClass()}
                                        aria-label={
                                            isAppPublic
                                                ? t.appVisibilityPublic
                                                : t.appVisibilityPrivate
                                        }
                                        title={
                                            isAppPublic
                                                ? t.appVisibilityPublic
                                                : t.appVisibilityPrivate
                                        }
                                        aria-pressed={isAppPublic}
                                        onClick={() =>
                                            setIsAppPublic((prev) => !prev)
                                        }
                                    >
                                        {isAppPublic ? (
                                            <svg
                                                className="h-5 w-5"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="1.75"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                aria-hidden
                                            >
                                                <rect
                                                    x="3"
                                                    y="11"
                                                    width="18"
                                                    height="11"
                                                    rx="2"
                                                />
                                                <path d="M7 11V7a5 5 0 0 1 9.9-1" />
                                            </svg>
                                        ) : (
                                            <svg
                                                className="h-5 w-5"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="1.75"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                aria-hidden
                                            >
                                                <rect
                                                    x="3"
                                                    y="11"
                                                    width="18"
                                                    height="11"
                                                    rx="2"
                                                />
                                                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                                            </svg>
                                        )}
                                    </button>
                                </div>
                                {errors.showName ? (
                                    <p className={formErrorClass} role="alert">
                                        {errors.showName}
                                    </p>
                                ) : null}
                            </div>

                            <div className="flex flex-col gap-2">
                                <label
                                    htmlFor={htmlDir ? undefined : 'website-url'}
                                    className={formLabelClass}
                                >
                                    {t.websiteUrlLabel}
                                    <span
                                        className="ml-0.5 text-red-500"
                                        aria-hidden
                                    >
                                        *
                                    </span>
                                </label>
                                <div className={formInputShellClass}>
                                    {htmlDir ? (
                                        <FormSingleSelect
                                            embedded
                                            aria-label={t.htmlEntryAria}
                                            value={htmlEntry}
                                            options={htmlEntries.map((item) => ({
                                                value: item.name,
                                                label: htmlEntryOptionLabel(
                                                    item.name,
                                                    item.sizeBytes,
                                                ),
                                            }))}
                                            onChange={(next) => {
                                                setHtmlEntry(next)
                                                if (errors.url) {
                                                    setErrors((prev) => ({
                                                        ...prev,
                                                        url: undefined,
                                                    }))
                                                }
                                            }}
                                        />
                                    ) : (
                                        <input
                                            id="website-url"
                                            type="url"
                                            inputMode="url"
                                            value={url}
                                            onChange={(e) => {
                                                setUrl(e.target.value)
                                                if (errors.url) {
                                                    setErrors((prev) => ({
                                                        ...prev,
                                                        url: undefined,
                                                    }))
                                                }
                                            }}
                                            aria-invalid={Boolean(errors.url)}
                                            className={formInputInnerClass}
                                            placeholder={t.websiteUrlPlaceholder}
                                            autoComplete="url"
                                        />
                                    )}
                                    <button
                                        type="button"
                                        className={formInputSuffixButtonClass()}
                                        aria-label={
                                            htmlDir
                                                ? t.htmlFolderClearAria
                                                : t.htmlFolderAria
                                        }
                                        title={
                                            htmlDir
                                                ? t.htmlFolderClearTitle
                                                : t.htmlFolderTitle
                                        }
                                        disabled={!htmlDir && !isTauriDesktop}
                                        onClick={() => {
                                            if (htmlDir) {
                                                handleClearHtmlFolder()
                                                return
                                            }
                                            void handlePickHtmlFolder()
                                        }}
                                    >
                                        {htmlDir ? (
                                            <svg
                                                className="h-5 w-5"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="1.75"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                aria-hidden
                                            >
                                                <path d="M18 6 6 18M6 6l12 12" />
                                            </svg>
                                        ) : (
                                            <svg
                                                className="h-5 w-5"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="1.75"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                aria-hidden
                                            >
                                                <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
                                            </svg>
                                        )}
                                    </button>
                                </div>
                                {errors.url ? (
                                    <p className={formErrorClass} role="alert">
                                        {errors.url}
                                    </p>
                                ) : null}
                            </div>

                            <div className="flex flex-col gap-2">
                                <label
                                    htmlFor="app-id"
                                    className={formLabelClass}
                                >
                                    {t.appIdLabel}
                                    <span
                                        className="ml-0.5 text-red-500"
                                        aria-hidden
                                    >
                                        *
                                    </span>
                                </label>
                                <div className={formInputShellClass}>
                                    <input
                                        id="app-id"
                                        type="text"
                                        value={appId}
                                        onChange={(e) => {
                                            setAppId(e.target.value)
                                            if (errors.appId) {
                                                setErrors((prev) => ({
                                                    ...prev,
                                                    appId: undefined,
                                                }))
                                            }
                                        }}
                                        aria-invalid={Boolean(errors.appId)}
                                        className={formInputInnerClass}
                                        placeholder={t.appIdPlaceholder}
                                        autoComplete="off"
                                    />
                                    <button
                                        type="button"
                                        className={formInputSuffixButtonClass()}
                                        aria-label={
                                            isCompanyOwner
                                                ? t.appOwnerCompany
                                                : t.appOwnerPersonal
                                        }
                                        title={
                                            isCompanyOwner
                                                ? t.appOwnerCompany
                                                : t.appOwnerPersonal
                                        }
                                        aria-pressed={isCompanyOwner}
                                        onClick={() =>
                                            setIsCompanyOwner((prev) => !prev)
                                        }
                                    >
                                        {isCompanyOwner ? (
                                            <svg
                                                className="h-5 w-5"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="1.75"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                aria-hidden
                                            >
                                                <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" />
                                                <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" />
                                                <path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" />
                                                <path d="M10 6h4" />
                                                <path d="M10 10h4" />
                                                <path d="M10 14h4" />
                                                <path d="M10 18h4" />
                                            </svg>
                                        ) : (
                                            <svg
                                                className="h-5 w-5"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="1.75"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                aria-hidden
                                            >
                                                <circle
                                                    cx="12"
                                                    cy="8"
                                                    r="4"
                                                />
                                                <path d="M4 20a8 8 0 0 1 16 0" />
                                            </svg>
                                        )}
                                    </button>
                                </div>
                                {errors.appId ? (
                                    <p className={formErrorClass} role="alert">
                                        {errors.appId}
                                    </p>
                                ) : null}
                            </div>

                            <div className="flex flex-col gap-2">
                                <label
                                    htmlFor="app-version"
                                    className={formLabelClass}
                                >
                                    {t.versionLabel}
                                    <span
                                        className="ml-0.5 text-red-500"
                                        aria-hidden
                                    >
                                        *
                                    </span>
                                </label>
                                <div className={formInputShellClass}>
                                    <input
                                        id="app-version"
                                        type="text"
                                        value={version}
                                        onChange={(e) => {
                                            setVersion(e.target.value)
                                            if (errors.version) {
                                                setErrors((prev) => ({
                                                    ...prev,
                                                    version: undefined,
                                                }))
                                            }
                                        }}
                                        aria-invalid={Boolean(errors.version)}
                                        className={formInputInnerClass}
                                        placeholder={t.versionPlaceholder}
                                        autoComplete="off"
                                    />
                                    <button
                                        type="button"
                                        className={formInputSuffixButtonClass()}
                                        aria-label={t.releaseHistory}
                                        title={t.releaseHistory}
                                        onClick={() =>
                                            setActiveSection('release-history')
                                        }
                                    >
                                        <svg
                                            className="h-5 w-5"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.75"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            aria-hidden
                                        >
                                            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                                            <path d="M3 3v5h5" />
                                            <path d="M12 7v5l4 2" />
                                        </svg>
                                    </button>
                                </div>
                                {errors.version ? (
                                    <p className={formErrorClass} role="alert">
                                        {errors.version}
                                    </p>
                                ) : null}
                            </div>

                            <div className="flex flex-col gap-2">
                                <span className={formLabelClass}>
                                    {t.iconLabel}
                                </span>
                                <div
                                    className={`${formInputClass} flex h-auto min-h-[5.5rem] flex-nowrap items-center gap-3 py-3`}
                                >
                                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg">
                                        <img
                                            src={
                                                iconDisplaySrc ||
                                                APP_ICON_PLACEHOLDER_SRC
                                            }
                                            alt=""
                                            className="h-full w-full object-cover"
                                        />
                                    </div>
                                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                                        <input
                                            ref={iconInputRef}
                                            id={iconInputId}
                                            type="file"
                                            accept="image/png,image/jpeg,image/webp"
                                            className="sr-only"
                                            onChange={handleIconChange}
                                        />
                                        <div className="flex flex-nowrap gap-2">
                                            <button
                                                type="button"
                                                className="flex h-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 px-3 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                                onClick={() =>
                                                    iconInputRef.current?.click()
                                                }
                                            >
                                                {t.iconUpload}
                                            </button>
                                            {icon ? (
                                                <button
                                                    type="button"
                                                    className="flex h-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 px-3 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                                    onClick={handleIconRemove}
                                                >
                                                    {t.iconRemove}
                                                </button>
                                            ) : null}
                                        </div>
                                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                            {t.iconHint}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-col gap-2">
                                <label
                                    htmlFor="app-description"
                                    className={formLabelClass}
                                >
                                    {t.descriptionLabel}
                                </label>
                                <textarea
                                    id="app-description"
                                    value={description}
                                    onChange={(e) =>
                                        setDescription(e.target.value)
                                    }
                                    rows={3}
                                    className={`${formInputClass} h-[5.5rem] resize-none py-3`}
                                    placeholder={t.descriptionPlaceholder}
                                    autoComplete="off"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            <div className="flex flex-col gap-2">
                                <span className={formLabelClass}>
                                    {t.windowModeLabel}
                                </span>
                                <FormSingleSelect
                                    aria-label={t.windowModeLabel}
                                    value={windowMode}
                                    options={[
                                        {
                                            value: 'desktop',
                                            label: t.windowModeDesktop,
                                        },
                                        {
                                            value: 'android',
                                            label: t.windowModeAndroid,
                                        },
                                        {
                                            value: 'ios',
                                            label: t.windowModeIos,
                                        },
                                        {
                                            value: 'ipad',
                                            label: t.windowModeIpad,
                                        },
                                        {
                                            value: 'custom',
                                            label: t.windowModeCustom,
                                        },
                                    ]}
                                    onChange={(value) =>
                                        handleWindowModeChange(
                                            value as WindowMode
                                        )
                                    }
                                />
                            </div>

                            <div className="flex flex-col gap-2">
                                <span className={formLabelClass}>
                                    {t.windowSizeLabel}
                                </span>
                                <div className="flex h-12 w-full items-center gap-2">
                                    <input
                                        id="window-width"
                                        type="number"
                                        min={1}
                                        inputMode="numeric"
                                        aria-label={t.windowSizeLabel}
                                        value={windowWidth}
                                        onChange={(e) =>
                                            handleWindowWidthChange(
                                                Number(e.target.value) || 0
                                            )
                                        }
                                        className={windowSizeInputClass}
                                        autoComplete="off"
                                    />
                                    <span
                                        className="shrink-0 text-base font-medium text-zinc-400 dark:text-zinc-500"
                                        aria-hidden
                                    >
                                        ×
                                    </span>
                                    <input
                                        id="window-height"
                                        type="number"
                                        min={1}
                                        inputMode="numeric"
                                        aria-label={t.windowSizeLabel}
                                        value={windowHeight}
                                        onChange={(e) =>
                                            handleWindowHeightChange(
                                                Number(e.target.value) || 0
                                            )
                                        }
                                        className={windowSizeInputClass}
                                        autoComplete="off"
                                    />
                                    <button
                                        type="button"
                                        className={headerIconButtonClass(false)}
                                        aria-label={t.windowSizeSwapAria}
                                        title={t.windowSizeSwapAria}
                                        onClick={handleWindowSizeSwap}
                                    >
                                        <svg
                                            className="h-5 w-5"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            aria-hidden
                                        >
                                            <g transform="rotate(-90 12 12)">
                                                <g transform="rotate(45 12 12)">
                                                    <rect
                                                        x="9"
                                                        y="6.75"
                                                        width="6"
                                                        height="10.5"
                                                        rx="1.25"
                                                    />
                                                </g>
                                                <path d="M9.67 3.31A9 9 0 0 0 3.84 15.8" />
                                                <path d="M4.22 13.42 3.84 15.8 1.77 14.56" />
                                                <path d="M14.33 20.69A9 9 0 0 0 20.16 8.2" />
                                                <path d="M19.78 10.58 20.16 8.2 22.23 9.44" />
                                            </g>
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            <div className="flex flex-col gap-2">
                                <label
                                    htmlFor="user-agent"
                                    className={`${formLabelClass} opacity-60`}
                                >
                                    {t.userAgentLabel}
                                </label>
                                <input
                                    id="user-agent"
                                    type="text"
                                    value={userAgent}
                                    onChange={(e) =>
                                        setUserAgent(e.target.value)
                                    }
                                    className={formInputClass}
                                    placeholder={t.userAgentPlaceholder}
                                    autoComplete="off"
                                    spellCheck={false}
                                    disabled
                                    title={t.featureComingSoon}
                                />
                            </div>

                            <div className="flex flex-col gap-2">
                                <label
                                    htmlFor="proxy-url"
                                    className={`${formLabelClass} opacity-60`}
                                >
                                    {t.proxyUrlLabel}
                                </label>
                                <input
                                    id="proxy-url"
                                    type="text"
                                    value={proxyUrl}
                                    onChange={(e) =>
                                        setProxyUrl(e.target.value)
                                    }
                                    className={formInputClass}
                                    placeholder={t.proxyUrlPlaceholder}
                                    autoComplete="off"
                                    spellCheck={false}
                                    disabled
                                    title={t.featureComingSoon}
                                />
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <div className={formLabelClass}>
                                {t.desktopFeaturesTitle}
                            </div>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 md:grid-cols-4">
                                {(
                                    [
                                        {
                                            id: 'debug-dev',
                                            label: t.phonePermDebugDev,
                                            checked: devtools,
                                            onChange: setDevtools,
                                        },
                                        {
                                            id: 'basic-auth',
                                            label: t.basicAuthLabel,
                                            checked: basicAuth,
                                            onChange: setBasicAuth,
                                        },
                                        {
                                            id: 'file-download',
                                            label: t.desktopFeatureFileDownload,
                                            checked: fileDownload,
                                            onChange: setFileDownload,
                                        },
                                        {
                                            id: 'notification-api',
                                            label: t.desktopFeatureNotificationApi,
                                            checked: notificationApi,
                                            onChange: setNotificationApi,
                                        },
                                    ] as const
                                ).map((item) => (
                                    <label
                                        key={item.id}
                                        htmlFor={item.id}
                                        className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                                    >
                                        <input
                                            id={item.id}
                                            type="checkbox"
                                            className={formCheckboxClass}
                                            checked={item.checked}
                                            onChange={(e) =>
                                                item.onChange(e.target.checked)
                                            }
                                        />
                                        <span className="min-w-0 text-sm text-zinc-800 dark:text-zinc-200">
                                            {item.label}
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        {saveStatus === 'error' && saveError ? (
                            <p
                                className={`${formErrorClass} text-center`}
                                role="alert"
                            >
                                {saveError}
                            </p>
                        ) : null}
                    </form>
                ) : activeSection === 'release-history' ? (
                    <ReleaseHistorySection
                        projectId={id}
                        locale={locale}
                        labels={releaseHistoryLabels(t)}
                    />
                ) : activeSection === 'desktop-settings' ? (
                    <DesktopConfigSection
                        labels={desktopConfigLabels(t)}
                        additionalBrowserArgs={additionalBrowserArgs}
                        onAdditionalBrowserArgsChange={setAdditionalBrowserArgs}
                        externalOpenRegex={externalOpenRegex}
                        onExternalOpenRegexChange={setExternalOpenRegex}
                        externalOpenRegexError={
                            isValidExternalOpenRegex(externalOpenRegex)
                                ? ''
                                : t.externalOpenRegexInvalid
                        }
                        keepWindow={keepWindow}
                        singleton={singleton}
                        disableContextMenu={disableContextMenu}
                        allowCors={allowCors}
                        bootAutoStart={bootAutoStart}
                        tauriApi={tauriApi}
                        tray={tray}
                        downloadToast={downloadToast}
                        downloadNotify={downloadNotify}
                        onKeepWindowChange={setKeepWindow}
                        onSingletonChange={setSingleton}
                        onDisableContextMenuChange={setDisableContextMenu}
                        onAllowCorsChange={setAllowCors}
                        onBootAutoStartChange={setBootAutoStart}
                        onTauriApiChange={setTauriApi}
                        onTrayChange={setTray}
                        onDownloadToastChange={setDownloadToast}
                        onDownloadNotifyChange={setDownloadNotify}
                        windowConfig={windowConfig}
                        onWindowConfigChange={(patch) =>
                            setWindowConfig((prev) => ({ ...prev, ...patch }))
                        }
                        disabled
                        disabledTitle={t.featureComingSoon}
                    />
                ) : activeSection === 'phone-config' ? (
                    <PhoneConfigSection
                        labels={phoneConfigLabels(t)}
                        safeArea={safeArea}
                        orientation={orientation}
                        onSafeAreaChange={setSafeArea}
                        onOrientationChange={setOrientation}
                        disabled
                        disabledTitle={t.featureComingSoon}
                    />
                ) : activeSection === 'unsigned-config' ? (
                    <WebclipConfigSection
                        labels={webclipConfigLabels(t)}
                        webclip={webclip}
                        onWebclipChange={(patch) =>
                            setWebclip((prev) =>
                                createDefaultWebclipConfig({
                                    ...prev,
                                    ...patch,
                                }),
                            )
                        }
                    />
                ) : activeSection === 'script-editor' ? (
                    <ScriptEditorSection
                        value={injectJs}
                        onChange={setInjectJs}
                    />
                ) : activeSection === 'startup-config' ? (
                    <StartupConfigSection
                        labels={startupConfigLabels(t)}
                        splashImage={splashImage}
                        splashDisplaySrc={splashDisplaySrc}
                        splashDurationMs={splashDurationMs}
                        splashClickUrl={splashClickUrl}
                        onSplashImageChange={setSplashImage}
                        onSplashDurationMsChange={setSplashDurationMs}
                        onSplashClickUrlChange={setSplashClickUrl}
                        authDisabled
                        disabledTitle={t.featureComingSoon}
                    />
                ) : (
                    <p className="text-sm leading-relaxed text-zinc-600 sm:text-base dark:text-zinc-400">
                        {getSectionPlaceholder()}
                    </p>
                )}
            </section>

            <PublishDialog
                key={
                    publishDialogOpen
                        ? `publish-${id}-${publishMode}`
                        : 'publish-closed'
                }
                open={publishDialogOpen}
                mode={publishMode}
                labels={
                    publishMode === 'mobile'
                        ? mobilePublishDialogLabels(
                              t,
                              packEnabled,
                              Boolean(htmlDir.trim()),
                          )
                        : publishDialogLabels(
                              t,
                              packEnabled,
                              Boolean(htmlDir.trim()),
                          )
                }
                initialValues={
                    publishMode === 'mobile'
                        ? {
                              method: '',
                              platforms: [
                                  ...DEFAULT_MOBILE_PUBLISH_DIALOG_PLATFORMS,
                              ],
                              description: description.trim(),
                          }
                        : {
                              method: PUBLISH_METHOD_LOCAL,
                              platforms: [...DEFAULT_PUBLISH_DIALOG_PLATFORMS],
                              description: description.trim(),
                          }
                }
                submitting={publishing}
                submitError={publishError}
                onClose={() => {
                    if (publishing) return
                    setPublishDialogOpen(false)
                    setPublishError('')
                }}
                onConfirm={handlePublishConfirm}
            />

            <MessageDialog
                open={deleteConfirmOpen}
                title={t.deleteProject}
                message={t.deleteProjectConfirm}
                cancelLabel={homeT.cancel}
                confirmLabel={isDeleting ? homeT.deleting : homeT.confirm}
                confirmDanger
                loading={isDeleting}
                onClose={() => {
                    if (isDeleting) return
                    setDeleteConfirmOpen(false)
                }}
                onConfirm={() => void confirmDeleteProject()}
            />

            <MessageDialog
                open={deleteAlert.open}
                message={deleteAlert.message}
                confirmLabel={homeT.confirm}
                onClose={() => setDeleteAlert({ open: false, message: '' })}
                onConfirm={() => setDeleteAlert({ open: false, message: '' })}
            />

            <AppIconEditor
                open={iconEditorOpen}
                source={editorSource}
                appId={id}
                initialTransform={
                    iconSource && editorSource === iconSource
                        ? iconTransform
                        : undefined
                }
                initialBorderRadius={
                    iconSource && editorSource === iconSource
                        ? iconRadius
                        : undefined
                }
                labels={{
                    title: t.iconEditorTitle,
                    cropHint: t.iconCropHint,
                    radiusLabel: t.iconRadiusLabel,
                    cancel: homeT.cancel,
                    confirm: homeT.confirm,
                }}
                onClose={handleIconEditorClose}
                onConfirm={handleIconEditorConfirm}
            />
        </PageShell>
    )
}
