import type {
  AdminActionLogItem,
  AdminOverviewData,
  AdminSystemData,
  AdminUserItem,
} from '@digitalscopelab/types'

import { api } from '.'

/**
 * 平台公共能力数据访问层（用户/审计/配置/系统/总览）。
 * 页面禁止绕过本层直接拼 admin API 路径（ADR-022 Phase 2 契约）。
 */

export function getOverview(): Promise<AdminOverviewData> {
  return api.get<AdminOverviewData>('/api/v1/admin/overview')
}

export interface UserListQuery {
  page: number
  pageSize: number
  search?: string
}

export function listUsers(
  query: UserListQuery,
): Promise<{ items: AdminUserItem[]; total: number }> {
  const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) })
  if (query.search !== undefined && query.search.length > 0) {
    params.set('search', query.search)
  }
  return api.get<{ items: AdminUserItem[]; total: number }>(
    `/api/v1/admin/users?${params.toString()}`,
  )
}

export function setUserStatus(userId: string, status: 'ACTIVE' | 'BANNED'): Promise<AdminUserItem> {
  return api.patch<AdminUserItem>(`/api/v1/admin/users/${userId}/status`, { status })
}

/** 用户数据处理：重置登录密码（服务端吊销该用户全部会话） */
export function resetUserPassword(userId: string, newPassword: string): Promise<{ ok: true }> {
  return api.patch<{ ok: true }>(`/api/v1/admin/users/${userId}/password`, { newPassword })
}

/** 用户数据处理：删除用户及其全部数据（不可恢复；服务端护栏：不可删自己/ADMIN） */
export function deleteUserAccount(userId: string): Promise<{ ok: true }> {
  return api.delete<{ ok: true }>(`/api/v1/admin/users/${userId}`)
}

/* ---------------- 用户完整画像（ADMIN-V2 #4） ---------------- */

export interface AdminUserTimelineEntry {
  at: string
  type: 'registered' | 'login' | 'logout' | 'admin_action' | 'project_created' | 'session_started'
  detail: string
  metadata?: Record<string, unknown>
}

export interface AdminUserDetailData extends AdminUserItem {
  activeSessions: Array<{ id: string; lastSeenAt: string; expiresAt: string; createdAt: string }>
  timeline: AdminUserTimelineEntry[]
  timelineTotal: number
}

export function getUserDetail(userId: string): Promise<AdminUserDetailData> {
  return api.get<AdminUserDetailData>(`/api/v1/admin/users/${userId}/detail`)
}

export function listAuditLogs(): Promise<{ items: AdminActionLogItem[] }> {
  return api.get<{ items: AdminActionLogItem[] }>('/api/v1/admin/logs')
}

/** P3-1：分页+过滤的 logs 查询（后端 cursor 延续） */
export interface AuditLogsPage {
  items: AdminActionLogItem[]
  nextCursor: string | null
  total: number
}

export interface AuditLogsQuery {
  product?: string
  action?: string
  before?: string
  pageSize?: number
}

export function listAuditLogsPaged(query: AuditLogsQuery = {}): Promise<AuditLogsPage> {
  const params = new URLSearchParams()
  if (query.product !== undefined && query.product.length > 0) params.set('product', query.product)
  if (query.action !== undefined && query.action.length > 0) params.set('action', query.action)
  if (query.before !== undefined && query.before.length > 0) params.set('before', query.before)
  params.set('pageSize', String(query.pageSize ?? 50))
  return api.get<AuditLogsPage>(`/api/v1/admin/logs?${params.toString()}`)
}

export function getSystemStatus(): Promise<AdminSystemData> {
  return api.get<AdminSystemData>('/api/v1/admin/system')
}

export function getSiteConfig(): Promise<Record<string, string>> {
  return api.get<Record<string, string>>('/api/v1/admin/config')
}

export function putSiteConfig(entries: Record<string, string>): Promise<Record<string, string>> {
  return api.put<Record<string, string>>('/api/v1/admin/config', entries)
}
