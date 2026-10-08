import { ApiClientError } from '@digitalscopelab/api-client'
import type {
  OpenAdminOverviewData,
  OpenProjectDetail,
  OpenProjectListItem,
} from '@digitalscopelab/types'

import { api } from '.'
import { publicConfig } from '@/config'

/**
 * Open 开源台数据访问层（/api/v1/admin/open/*，ADR-030）。
 * 类型复用生态契约包 @digitalscopelab/types（Open* 系列，ADR-027 镜像）。
 */

export type { OpenAdminOverviewData, OpenProjectDetail, OpenProjectListItem }

/** 项目创建/编辑载荷（与 api 侧 zod schema 对齐；enUS 空串 = 未提供英文） */
export interface OpenProjectInput {
  slug: string
  name: string
  tagline: { zhCN: string; enUS: string }
  description: { zhCN: string; enUS: string }
  tags: string[]
  platforms: string[]
  license: string
  repoUrl: string | null
  featured: boolean
  order: number
}

export interface OpenReleaseInput {
  version: string
  channel: 'STABLE' | 'BETA'
  changelog: { zhCN: string; enUS: string } | null
}

export interface OpenSourceFileInput {
  path: string
  language: string
  content: string
  order: number
}

export function getOpenOverview(): Promise<OpenAdminOverviewData> {
  return api.get<OpenAdminOverviewData>('/api/v1/admin/open/overview')
}

export function listOpenProjects(): Promise<{ items: OpenProjectDetail[] }> {
  return api.get<{ items: OpenProjectDetail[] }>('/api/v1/admin/open/projects')
}

export function getOpenProject(id: string): Promise<OpenProjectDetail> {
  return api.get<OpenProjectDetail>(`/api/v1/admin/open/projects/${id}`)
}

export function createOpenProject(input: OpenProjectInput): Promise<OpenProjectDetail> {
  return api.post<OpenProjectDetail>('/api/v1/admin/open/projects', input)
}

export function updateOpenProject(
  id: string,
  input: Partial<OpenProjectInput>,
): Promise<OpenProjectDetail> {
  return api.patch<OpenProjectDetail>(`/api/v1/admin/open/projects/${id}`, input)
}

export function deleteOpenProject(id: string): Promise<{ deleted: boolean }> {
  return api.delete<{ deleted: boolean }>(`/api/v1/admin/open/projects/${id}`)
}

export function publishOpenProject(id: string): Promise<OpenProjectDetail> {
  return api.post<OpenProjectDetail>(`/api/v1/admin/open/projects/${id}/publish`)
}

export function unpublishOpenProject(id: string): Promise<OpenProjectDetail> {
  return api.post<OpenProjectDetail>(`/api/v1/admin/open/projects/${id}/unpublish`)
}

export function createOpenRelease(
  projectId: string,
  input: OpenReleaseInput,
): Promise<OpenProjectDetail> {
  return api.post<OpenProjectDetail>(`/api/v1/admin/open/projects/${projectId}/releases`, input)
}

export function updateOpenRelease(
  releaseId: string,
  input: Partial<OpenReleaseInput>,
): Promise<OpenProjectDetail> {
  return api.patch<OpenProjectDetail>(`/api/v1/admin/open/releases/${releaseId}`, input)
}

export function deleteOpenRelease(releaseId: string): Promise<OpenProjectDetail> {
  return api.delete<OpenProjectDetail>(`/api/v1/admin/open/releases/${releaseId}`)
}

export function publishOpenRelease(releaseId: string): Promise<OpenProjectDetail> {
  return api.post<OpenProjectDetail>(`/api/v1/admin/open/releases/${releaseId}/publish`)
}

export function unpublishOpenRelease(releaseId: string): Promise<OpenProjectDetail> {
  return api.post<OpenProjectDetail>(`/api/v1/admin/open/releases/${releaseId}/unpublish`)
}

export function deleteOpenArtifact(artifactId: string): Promise<OpenProjectDetail> {
  return api.delete<OpenProjectDetail>(`/api/v1/admin/open/artifacts/${artifactId}`)
}

export function createOpenSourceFile(
  projectId: string,
  input: OpenSourceFileInput,
): Promise<OpenProjectDetail> {
  return api.post<OpenProjectDetail>(`/api/v1/admin/open/projects/${projectId}/source-files`, input)
}

export function updateOpenSourceFile(
  fileId: string,
  input: OpenSourceFileInput,
): Promise<OpenProjectDetail> {
  return api.patch<OpenProjectDetail>(`/api/v1/admin/open/source-files/${fileId}`, input)
}

export function deleteOpenSourceFile(fileId: string): Promise<OpenProjectDetail> {
  return api.delete<OpenProjectDetail>(`/api/v1/admin/open/source-files/${fileId}`)
}

/** 手动触发前台重建 Webhook（不改数据） */
export function triggerOpenRebuild(): Promise<{
  triggered: boolean
  webhookUrlConfigured: boolean
  deploymentId: number
  status: string
}> {
  return api.post('/api/v1/admin/open/rebuild')
}

export interface OpenDeployment {
  id: number
  targetEnvironment: string
  contentRevision: string
  status: string
  sourceCommit: string | null
  artifactHash: string | null
  releaseId: string | null
  error: string | null
  createdAt: string
  verifiedAt: string | null
}
export function listOpenDeployments(): Promise<{ items: OpenDeployment[] }> {
  return api.get('/api/v1/admin/open/deployments')
}

/**
 * 发行包上传（multipart；XHR 以获得进度回调——安装包可能达数百 MB）。
 * 与 blog 媒体上传同模式（api-client 的 JSON 封装不承载 FormData）。
 */
export function uploadOpenArtifact(
  releaseId: string,
  file: File,
  options: { platform?: string | null; onProgress?: (fraction: number) => void } = {},
): Promise<OpenProjectDetail> {
  return new Promise((resolve, reject) => {
    const form = new FormData()
    form.append('file', file, file.name)
    if (options.platform != null && options.platform.length > 0) {
      form.append('platform', options.platform)
    }

    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${publicConfig.apiBaseUrl}/api/v1/admin/open/releases/${releaseId}/artifacts`)
    xhr.withCredentials = true
    xhr.responseType = 'text'

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && options.onProgress !== undefined) {
        options.onProgress(event.loaded / event.total)
      }
    }
    xhr.onerror = () => {
      reject(new ApiClientError('NETWORK_ERROR', '网络异常，请稍后重试', 0))
    }
    xhr.onload = () => {
      let payload: unknown = null
      try {
        payload = JSON.parse(xhr.responseText) as unknown
      } catch {
        payload = null
      }
      const failure = payload as {
        success?: boolean
        data?: OpenProjectDetail
        error?: { code: string; message: string }
      } | null
      // 200 但非 JSON/缺 data（代理层异常响应等）也按失败处理——
      // 否则 resolve(undefined.data) 会在事件回调里抛错且 Promise 永不落定
      const ok =
        xhr.status >= 200 &&
        xhr.status < 300 &&
        failure?.success !== false &&
        failure?.data !== undefined
      if (!ok) {
        reject(
          new ApiClientError(
            failure?.error?.code ?? 'HTTP_ERROR',
            failure?.error?.message ?? `上传失败（HTTP ${xhr.status}）`,
            xhr.status,
          ),
        )
        return
      }
      resolve(failure?.data as OpenProjectDetail)
    }
    xhr.send(form)
  })
}
