import { api } from '.'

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
  dataSource: 'LOCAL_SAMPLE' | 'LIVE'
  methodology: string
  coverage: { firstDate: string | null; lastDate: string | null }
  today: ToolsDaySummary | null
  yesterday: ToolsDaySummary | null
  trend7d: ToolsDaySummary[]
  trend30d: ToolsDaySummary[]
  topTools: Array<{ toolSlug: string; pageViews: number; share: number }>
  notFound30d: number
  toolsRegistered: number
}

export interface ToolsUsageRow {
  toolSlug: string
  pageViews: number
  estimatedVisitors: number
  notFoundCount: number
  deviceSplit: { mobile: number; desktop: number; unknown: number }
}

export interface ToolsUsageReport {
  dataSource: 'LOCAL_SAMPLE' | 'LIVE'
  days: number
  rows: ToolsUsageRow[]
}

export const TOOL_SLUG_LABELS: Record<string, string> = {
  home: '首页',
  json: 'JSON 格式化',
  jwt: 'JWT 解码',
  base64: 'Base64 编解码',
  uuid: 'UUID 生成',
  regex: '正则测试',
  markdown: 'Markdown 预览',
  timestamp: '时间戳转换',
  cron: 'Cron 解析',
  other: '其他页面',
}

export function toolLabel(slug: string): string {
  return TOOL_SLUG_LABELS[slug] ?? slug
}

export function getToolsAnalytics(): Promise<ToolsAnalyticsOverview> {
  return api.get<ToolsAnalyticsOverview>('/api/v1/admin/tools/analytics')
}

export function getToolsUsage(days = 30): Promise<ToolsUsageReport> {
  return api.get<ToolsUsageReport>(`/api/v1/admin/tools/usage?days=${days}`)
}
