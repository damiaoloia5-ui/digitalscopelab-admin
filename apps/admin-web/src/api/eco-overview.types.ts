/** W1.1/C16：生态概览类型（api eco-overview.routes.ts 契约镜像） */

export interface EcoOverviewCard {
  id: 'diagram' | 'blog' | 'tools' | 'intelligence' | 'api' | 'database'
  status: 'up' | 'degraded' | 'unknown'
  detail: string
  metrics?: Record<string, string | number>
  asOf: string
}

export interface EcoOverview {
  cards: EcoOverviewCard[]
  cachedAt: string
}
