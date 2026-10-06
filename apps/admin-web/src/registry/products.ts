/**
 * Product Registry —— DigitalScope Admin 的产品模块注册表。
 *
 * 新产品接入后台 = 在此注册一个 ProductDefinition（并落地其页面/路由/API）。
 * 只允许注册真实已上线的模块；禁止用占位条目制造未交付入口。
 */

export interface ProductNavItem {
  label: string
  to: string
}

export interface ProductDefinition {
  /** 产品唯一 id（与 API 命名空间 /api/v1/admin/<id>/* 对齐） */
  id: string
  /** 展示名（品牌全名） */
  name: string
  /** 业务切换器中文名（查验 #1：菜单内容中文化） */
  nameZh: string
  /** lucide 图标 key（业务切换器左侧图标） */
  icon: string
  /** 一句话定位（切换器选中态展示） */
  tagline: string
  /** 该产品管理路由命名空间，如 /diagram */
  routeBase: string
  /** 业务切换到该产品时的落地路由 */
  landing: string
  /** 产品分组在侧边栏中的排序 */
  order: number
  /** capability 元数据：为未来权限模型（diagram.manage 等）预留；当前为 role-based 执行 */
  permissions: string[]
  /** 该产品的模块导航 */
  nav: ProductNavItem[]
}

/** 当前真实存在的产品模块（main 等在各自阶段接入时注册） */
export const products: ProductDefinition[] = [
  {
    id: 'diagram',
    name: 'DigitalScope Diagram',
    nameZh: '图表制图',
    icon: 'workflow',
    tagline: '在线软件工程制图',
    routeBase: '/diagram',
    landing: '/diagram/projects',
    order: 10,
    permissions: ['diagram.manage'],
    nav: [
      { label: '项目', to: '/diagram/projects' },
      { label: '使用统计', to: '/diagram/analytics' },
    ],
  },
  {
    id: 'intelligence',
    name: 'DigitalScope Intelligence',
    nameZh: '全球情报',
    icon: 'radar',
    tagline: 'AI 驱动的科技情报',
    routeBase: '/intelligence',
    landing: '/intelligence',
    order: 15,
    permissions: ['intelligence.operate'],
    nav: [{ label: '运营面', to: '/intelligence' }],
  },
  {
    id: 'blog',
    name: 'DigitalScope Blog',
    nameZh: '技术博客',
    icon: 'pen-line',
    tagline: '独立技术出版',
    routeBase: '/blog',
    landing: '/blog',
    order: 20,
    permissions: ['blog.manage'],
    nav: [
      { label: '总览', to: '/blog' },
      { label: '文章', to: '/blog/posts' },
      { label: '系列', to: '/blog/series' },
      { label: '媒体', to: '/blog/media' },
      { label: '分类与标签', to: '/blog/taxonomy' },
      { label: '互动管理', to: '/blog/interactivity' },
      { label: '导入', to: '/blog/import' },
    ],
  },
  {
    id: 'open',
    name: 'DigitalScope Open',
    nameZh: '开源台',
    icon: 'package-open',
    tagline: '个人项目开源发布台',
    routeBase: '/open',
    landing: '/open/projects',
    order: 25,
    permissions: ['open.manage'],
    nav: [{ label: '项目', to: '/open/projects' }],
  },
  {
    id: 'main',
    name: 'DigitalScopeLab Main',
    nameZh: '品牌总站',
    icon: 'globe',
    tagline: '生态入口与导航',
    routeBase: '/main',
    landing: '/main',
    order: 30,
    permissions: ['main.manage'],
    nav: [
      { label: '总览与发布', to: '/main' },
      { label: '产品矩阵', to: '/main/services' },
      { label: '更新日志', to: '/main/updates' },
    ],
  },
  {
    id: 'tools',
    name: 'DigitalScope Tools',
    nameZh: '开发者工具',
    icon: 'wrench',
    tagline: '十余个浏览器本地工具（registry 派生）',
    routeBase: '/tools',
    landing: '/tools',
    order: 40,
    permissions: ['tools.operate'],
    nav: [
      { label: '总览', to: '/tools' },
      { label: '工具用量', to: '/tools/usage' },
      { label: '错误统计', to: '/tools/errors' },
    ],
  },
]

export function getProduct(id: string): ProductDefinition | undefined {
  return products.find((product) => product.id === id)
}
