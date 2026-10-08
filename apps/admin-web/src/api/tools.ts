import { api } from '.'

export interface ToolsManifest {
  version: string
  buildTime: string
  count: number
  tools: Array<{ slug: string; nameZh: string; nameEn: string; category: string }>
}

/**
 * Tools 运营/分析数据访问层（Round-2 §11）。
 * 服务端聚合契约（/api/v1/admin/tools/*）：只读日聚合；
 * dataSource=LOCAL_SAMPLE 时页面必须明示「本地样例」，不冒充线上数据。
 */

export interface ToolsDaySummary {
  date: string
  estimatedVisitors: number
  pageViews: number
  notFound: number
}

export interface ToolsAnalyticsOverview {
  dataSource: 'LOCAL_SAMPLE' | 'LIVE' | 'UNKNOWN'
  methodology: string
  coverage: { firstDate: string | null; lastDate: string | null }
  today: ToolsDaySummary | null
  yesterday: ToolsDaySummary | null
  trend7d: ToolsDaySummary[]
  trend30d: ToolsDaySummary[]
  topTools: Array<{ toolSlug: string; pageViews: number; share: number }>
  notFound30d: number
  toolsRegistered: number | null
  manifest?: ToolsManifest | null
  lastIngestAt?: string | null
  freshness?: 'FRESH' | 'STALE' | 'UNKNOWN'
}

export interface ToolsUsageRow {
  toolSlug: string
  pageViews: number
  estimatedVisitors: number
  notFoundCount: number
  serverErrorCount: number
  deviceSplit: { mobile: number; desktop: number; unknown: number }
}

export interface ToolsUsageReport {
  dataSource: 'LOCAL_SAMPLE' | 'LIVE' | 'UNKNOWN'
  manifest?: ToolsManifest | null
  days: number
  rows: ToolsUsageRow[]
}

export function toolLabel(slug: string, manifest?: ToolsManifest | null): string {
  if (slug === 'home') return '首页'
  if (slug === 'other') return '其他页面'
  return manifest?.tools.find((tool) => tool.slug === slug)?.nameZh ?? `${slug}（历史或未登记）`
}

export function getToolsAnalytics(): Promise<ToolsAnalyticsOverview> {
  return api.get<ToolsAnalyticsOverview>('/api/v1/admin/tools/analytics')
}

export function getToolsUsage(days = 30): Promise<ToolsUsageReport> {
  return api.get<ToolsUsageReport>(`/api/v1/admin/tools/usage?days=${days}`)
}
