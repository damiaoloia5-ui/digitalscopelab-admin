import { api } from '.'

/**
 * Intelligence 运营面数据访问层（Phase 6.8 P1-1）。
 * 全部经 Core API 的 requireAdmin 认证代理（/api/v1/admin/intelligence/*）；
 * 浏览器永不持有 INTELLIGENCE_SERVICE_TOKEN。
 */

export interface IntelOverview {
  ok?: boolean
  [key: string]: unknown
}

export interface IntelArticle {
  id: number
  title: string
  status?: string
  [key: string]: unknown
}

export interface IntelBrief {
  briefDate: string
  status?: string
  [key: string]: unknown
}

export interface IntelJob {
  id?: number | string
  kind?: string
  status?: string
  [key: string]: unknown
}

export function getIntelOverview(): Promise<IntelOverview> {
  return api.get<IntelOverview>('/api/v1/admin/intelligence/overview')
}

export function listIntelArticles(query?: {
  page?: number
  pageSize?: number
  status?: string
}): Promise<{ items?: IntelArticle[]; [key: string]: unknown }> {
  const params = new URLSearchParams()
  if (query?.page !== undefined) params.set('page', String(query.page))
  if (query?.pageSize !== undefined) params.set('pageSize', String(query.pageSize))
  if (query?.status !== undefined && query.status.length > 0) params.set('status', query.status)
  const qs = params.toString()
  return api.get<{ items?: IntelArticle[] }>(
    `/api/v1/admin/intelligence/articles${qs.length > 0 ? `?${qs}` : ''}`,
  )
}

export function listIntelJobs(): Promise<{ items?: IntelJob[]; [key: string]: unknown }> {
  return api.get<{ items?: IntelJob[] }>('/api/v1/admin/intelligence/jobs')
}

export type IntelJobKind = 'FETCH' | 'ENRICH' | 'SCORE' | 'TREND' | 'BRIEF'

export function triggerIntelJob(kind: IntelJobKind): Promise<Record<string, unknown>> {
  return api.post<Record<string, unknown>>(`/api/v1/admin/intelligence/jobs/${kind}/trigger`)
}

export function listIntelBriefs(): Promise<{ items?: IntelBrief[]; [key: string]: unknown }> {
  return api.get<{ items?: IntelBrief[] }>('/api/v1/admin/intelligence/briefs')
}

export function getIntelBrief(date: string): Promise<IntelBrief> {
  return api.get<IntelBrief>(`/api/v1/admin/intelligence/briefs/${date}`)
}

export function publishIntelBrief(date: string): Promise<Record<string, unknown>> {
  return api.post<Record<string, unknown>>(`/api/v1/admin/intelligence/briefs/${date}/publish`)
}

export function unpublishIntelBrief(date: string): Promise<Record<string, unknown>> {
  return api.post<Record<string, unknown>>(`/api/v1/admin/intelligence/briefs/${date}/unpublish`)
}
