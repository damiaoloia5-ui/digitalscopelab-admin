import { api } from './index'

import type { EcoOverview, EcoOverviewCard } from './eco-overview.types'

export type { EcoOverview, EcoOverviewCard }

/** W1.1/C16：Admin 首页 System Overview 前端数据层（api 客户端封装） */

export async function getEcoOverview(): Promise<EcoOverview> {
  return api.get<EcoOverview>('/api/v1/admin/overview/eco')
}
