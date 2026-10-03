import { products, type ProductDefinition } from './products'

/**
 * 业务域导航模型（Round-2 §3–§6）：侧边栏一次只显示当前业务的菜单，
 * 由业务切换器（Platform / Diagram / Intelligence / Blog / Main / Tools）切换。
 * URL 是权威来源：深链/刷新/前进后退按路由前缀还原业务上下文；
 * localStorage 仅记忆用户最后一次显式选择（安全 UI 态，无敏感数据）。
 * 未来新产品（如 YanXi）= products.ts 注册 + businesses 自动纳入，无需再改壳层。
 */

export interface NavItem {
  label: string
  to?: string
  /** 预留的规划中条目标记；当前注册表只允许真实已上线模块 */
  planned?: boolean
}

export interface NavGroup {
  title: string
  items: NavItem[]
}

export type BusinessId =
  'platform' | 'diagram' | 'intelligence' | 'blog' | 'open' | 'main' | 'tools'

export interface BusinessDefinition {
  id: BusinessId
  /** 切换器/顶栏展示名 */
  name: string
  /** 业务命名空间路由前缀（platform 承载平台公共路由） */
  routeBase: string
  /** 切换到该业务时的落地路由 */
  landing: string
  /** 侧边栏分组（仅当前业务渲染） */
  groups: NavGroup[]
}

const PLATFORM_BUSINESS: BusinessDefinition = {
  id: 'platform',
  name: 'Platform',
  routeBase: '',
  landing: '/',
  groups: [
    {
      title: '平台',
      items: [
        { label: '概览', to: '/' },
        { label: '用户', to: '/users' },
        { label: '审计日志', to: '/audit' },
        { label: '监控', to: '/system/monitoring' },
        { label: '平台设置', to: '/settings' },
      ],
    },
  ],
}

/** 去掉生态前缀的短名：DigitalScope Intelligence → Intelligence */
function shortName(name: string): string {
  return name.replace(/^DigitalScope(?:Lab)? /, '')
}

function businessFromProduct(product: ProductDefinition): BusinessDefinition {
  return {
    id: product.id as BusinessId,
    name: shortName(product.name),
    routeBase: product.routeBase,
    landing: product.landing,
    groups: [{ title: shortName(product.name), items: product.nav }],
  }
}

export const businesses: BusinessDefinition[] = [
  PLATFORM_BUSINESS,
  ...[...products].sort((a, b) => a.order - b.order).map(businessFromProduct),
]

export function getBusiness(id: BusinessId): BusinessDefinition {
  const found = businesses.find((business) => business.id === id)
  if (found === undefined) return PLATFORM_BUSINESS
  return found
}

/** URL 权威：按路由前缀（最长匹配）还原业务；未命中归 Platform */
export function businessForPath(path: string): BusinessId {
  const matched = businesses
    .filter((business) => business.routeBase !== '')
    .sort((a, b) => b.routeBase.length - a.routeBase.length)
    .find((business) => path === business.routeBase || path.startsWith(`${business.routeBase}/`))
  return matched?.id ?? 'platform'
}

/** 当前业务的侧边栏分组（§4：不同时展开所有业务组） */
export function buildNavGroups(businessId: BusinessId): NavGroup[] {
  return getBusiness(businessId).groups
}

/* ---------------- 最后选择持久化（安全本地 UI 态） ---------------- */

const STORAGE_KEY = 'dsl-admin-business'

export function loadPersistedBusiness(): BusinessId | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored !== null && businesses.some((business) => business.id === stored)) {
      return stored as BusinessId
    }
  } catch {
    /* storage 不可用——仅内存态 */
  }
  return null
}

export function persistBusiness(id: BusinessId): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, id)
  } catch {
    /* storage 不可用——忽略 */
  }
}
