'use client'

import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import {
    createDefaultAppConfig,
    normalizeAppConfig,
    type AppConfig,
} from '@/lib/app-config'
import type { ApiProject, ProjectStatus } from '@/lib/project-types'

/** Local app document — AppConfig + optional cloud sync fields. */
export type Project = ApiProject

function isProjectStatus(value: unknown): value is ProjectStatus {
    return value === 'normal' || value === 'publishing' || value === 'banned'
}

export function normalizeProject(
    raw: Partial<Project> | null | undefined,
): Project {
    const base = normalizeAppConfig(raw)
    const src = raw ?? {}
    return {
        ...base,
        serverId:
            typeof src.serverId === 'number' && Number.isFinite(src.serverId)
                ? src.serverId
                : undefined,
        status: isProjectStatus(src.status) ? src.status : undefined,
        syncDirty: src.syncDirty === true ? true : undefined,
    }
}

function sortProjectsByCreatedAt(projects: Project[]): Project[] {
    return [...projects].sort((a, b) => a.createdAt - b.createdAt)
}

type ProjectState = {
    projects: Project[]
    hydrated: boolean
    setHydrated: (value: boolean) => void
    setProjects: (projects: Project[]) => void
    upsertProject: (project: Project) => void
    updateProject: (id: string, patch: Partial<Project>) => void
    deleteProject: (id: string) => void
    getProjectById: (id: string) => Project | undefined
    createLocalProject: (showName: string) => Project
}

export const useProjectStore = create<ProjectState>()(
    persist(
        (set, get) => ({
            projects: [],
            hydrated: false,
            setHydrated: (value) => set({ hydrated: value }),
            setProjects: (projects) =>
                set({
                    projects: sortProjectsByCreatedAt(
                        projects.map((p) => normalizeProject(p)),
                    ),
                }),
            upsertProject: (project) =>
                set((state) => {
                    const next = normalizeProject(project)
                    const index = state.projects.findIndex(
                        (item) => item.id === next.id,
                    )
                    if (index === -1) {
                        return {
                            projects: sortProjectsByCreatedAt([
                                ...state.projects,
                                next,
                            ]),
                        }
                    }
                    const projects = [...state.projects]
                    projects[index] = next
                    return { projects: sortProjectsByCreatedAt(projects) }
                }),
            updateProject: (id, patch) =>
                set((state) => ({
                    projects: state.projects.map((item) => {
                        if (item.id !== id) return item
                        const desktopPatch = patch.desktop
                        const windowPatch = patch.window
                        const launchPatch = patch.launch
                        const downloadUrlPatch = patch.downloadUrl
                        return normalizeProject({
                            ...item,
                            ...patch,
                            mobile: patch.mobile
                                ? { ...item.mobile, ...patch.mobile }
                                : item.mobile,
                            webclip: patch.webclip
                                ? { ...item.webclip, ...patch.webclip }
                                : item.webclip,
                            window: windowPatch
                                ? { ...item.window, ...windowPatch }
                                : item.window,
                            launch: launchPatch
                                ? { ...item.launch, ...launchPatch }
                                : item.launch,
                            downloadUrl: downloadUrlPatch
                                ? { ...item.downloadUrl, ...downloadUrlPatch }
                                : item.downloadUrl,
                            desktop: desktopPatch
                                ? {
                                      ...item.desktop,
                                      ...desktopPatch,
                                      iconTransform: desktopPatch.iconTransform
                                          ? {
                                                ...item.desktop.iconTransform,
                                                ...desktopPatch.iconTransform,
                                            }
                                          : item.desktop.iconTransform,
                                  }
                                : item.desktop,
                            updatedAt: patch.updatedAt ?? Date.now(),
                        })
                    }),
                })),
            deleteProject: (id) =>
                set((state) => ({
                    projects: state.projects.filter((item) => item.id !== id),
                })),
            getProjectById: (id) =>
                get().projects.find((item) => item.id === id),
            createLocalProject: (showName) => {
                const project = createDefaultAppConfig(showName)
                get().upsertProject(project)
                return project
            },
        }),
        {
            name: 'pacbao-projects',
            storage: createJSONStorage(() => localStorage),
            version: 9,
            partialize: (state) => ({ projects: state.projects }),
            migrate: (persisted, version) => {
                // Schema break: drop pre-v8 local projects (no legacy compat).
                if (version < 8) {
                    return { projects: [] }
                }
                const state = (persisted ?? {}) as { projects?: unknown[] }
                const projects = Array.isArray(state.projects)
                    ? state.projects
                    : []
                return {
                    projects: sortProjectsByCreatedAt(
                        projects.map((item) =>
                            normalizeProject(item as Partial<AppConfig>),
                        ),
                    ),
                }
            },
            onRehydrateStorage: () => (state) => {
                // Same persist version skips migrate; fill newly added desktop fields.
                if (state) state.setProjects(state.projects)
                state?.setHydrated(true)
            },
        },
    ),
)

export const selectProjects = (state: ProjectState) => state.projects
export const selectSetProjects = (state: ProjectState) => state.setProjects
export const selectProjectHydrated = (state: ProjectState) => state.hydrated
export const selectUpsertProject = (state: ProjectState) => state.upsertProject
export const selectUpdateProject = (state: ProjectState) => state.updateProject
export const selectDeleteProject = (state: ProjectState) => state.deleteProject
export const selectCreateLocalProject = (state: ProjectState) =>
    state.createLocalProject
export const selectProjectById = (id: string) => (state: ProjectState) =>
    state.projects.find((item) => item.id === id)
