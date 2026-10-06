import { createRouter, createWebHistory } from 'vue-router'

import { installRouteProgress } from '@digitalscopelab/ui'

import { useAdminUserStore } from '@/stores/admin-user'

/**
 * DigitalScope Admin 路由：
 * - `/` 总览（生态级计数）
 * - `/diagram/*` `/intelligence` `/blog/*` `/open/*` `/main/*` `/tools/*` 产品模块
 *   （Product Registry 中的六个产品；/open 为开源台，ADR-030）
 * - `/users` `/audit` `/settings` 平台公共能力
 * - `/system/*` 系统能力
 * - 历史 URL（/projects /analytics /logs /config）全部兼容重定向，不静默失效
 */
const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/pages/LoginPage.vue'),
      meta: { title: '登录 · DigitalScope Admin', public: true },
    },
    {
      path: '/',
      name: 'overview',
      component: () => import('@/pages/OverviewPage.vue'),
      meta: { title: '概览 · DigitalScope Admin' },
    },

    // ---- 产品模块：DigitalScope Diagram ----
    {
      path: '/diagram',
      redirect: '/diagram/projects',
    },
    {
      path: '/diagram/projects',
      name: 'diagram-projects',
      component: () => import('@/modules/diagram/pages/ProjectsPage.vue'),
      meta: { title: 'Diagram 项目 · DigitalScope Admin' },
    },
    {
      path: '/diagram/analytics',
      name: 'diagram-analytics',
      component: () => import('@/modules/diagram/pages/AnalyticsPage.vue'),
      meta: { title: 'Diagram 使用统计 · DigitalScope Admin' },
    },

    // ---- 产品模块：DigitalScope Intelligence（运营面，Phase 6.8 P1-1） ----
    {
      path: '/intelligence',
      name: 'intelligence',
      component: () => import('@/modules/intelligence/pages/IntelligencePage.vue'),
      meta: { title: 'Intelligence 运营面' },
    },

    // ---- 产品模块：DigitalScope Blog（CMS） ----
    {
      path: '/blog',
      name: 'blog-overview',
      component: () => import('@/modules/blog/pages/BlogOverviewPage.vue'),
      meta: { title: 'Blog 总览 · DigitalScope Admin' },
    },
    {
      path: '/blog/posts',
      name: 'blog-posts',
      component: () => import('@/modules/blog/pages/BlogPostsPage.vue'),
      meta: { title: 'Blog 文章 · DigitalScope Admin' },
    },
    {
      path: '/blog/posts/:id',
      name: 'blog-post-edit',
      component: () => import('@/modules/blog/pages/BlogPostEditPage.vue'),
      // 写作编辑器自带完整外壳（Topbar/状态栏），隐藏 AdminLayout 侧栏与顶栏
      meta: { title: '写作 · DigitalScope Admin', hideShell: true },
    },
    {
      path: '/blog/series',
      name: 'blog-series',
      component: () => import('@/modules/blog/pages/BlogSeriesPage.vue'),
      meta: { title: 'Blog 系列 · DigitalScope Admin' },
    },
    {
      path: '/blog/media',
      name: 'blog-media',
      component: () => import('@/modules/blog/pages/BlogMediaPage.vue'),
      meta: { title: 'Blog 媒体库 · DigitalScope Admin' },
    },
    {
      path: '/blog/import',
      name: 'blog-import',
      component: () => import('@/modules/blog/pages/BlogImportPage.vue'),
      meta: { title: 'Blog 导入中心 · DigitalScope Admin' },
    },
    {
      path: '/blog/interactivity',
      name: 'blog-interactivity',
      component: () => import('@/modules/blog/pages/BlogInteractivityPage.vue'),
      meta: { title: 'Blog 互动管理 · DigitalScope Admin' },
    },
    {
      path: '/blog/taxonomy',
      name: 'blog-taxonomy',
      component: () => import('@/modules/blog/pages/BlogTaxonomyPage.vue'),
      meta: { title: 'Blog 分类与标签 · DigitalScope Admin' },
    },

    // ---- 产品模块：DigitalScope Open（开源台，ADR-030） ----
    {
      path: '/open',
      redirect: '/open/projects',
    },
    {
      path: '/open/projects',
      name: 'open-projects',
      component: () => import('@/modules/open/pages/OpenProjectsPage.vue'),
      meta: { title: 'Open 项目 · DigitalScope Admin' },
    },
    {
      path: '/open/projects/:id',
      name: 'open-project-edit',
      component: () => import('@/modules/open/pages/OpenProjectEditPage.vue'),
      meta: { title: 'Open 项目编辑 · DigitalScope Admin' },
    },

    // ---- 产品模块：DigitalScopeLab Main（CMS + 发布链） ----
    {
      path: '/main',
      name: 'main-overview',
      component: () => import('@/modules/main/pages/MainOverviewPage.vue'),
      meta: { title: 'Main 总览与发布 · DigitalScope Admin' },
    },
    {
      path: '/main/services',
      name: 'main-services',
      component: () => import('@/modules/main/pages/MainServicesPage.vue'),
      meta: { title: 'Main 产品矩阵 · DigitalScope Admin' },
    },
    {
      path: '/main/updates',
      name: 'main-updates',
      component: () => import('@/modules/main/pages/MainUpdatesPage.vue'),
      meta: { title: 'Main 更新日志 · DigitalScope Admin' },
    },

    // ---- 产品模块：DigitalScope Tools（运营/分析，Round-2 §11） ----
    {
      path: '/tools',
      name: 'tools-overview',
      component: () => import('@/modules/tools/pages/ToolsOverviewPage.vue'),
      meta: { title: 'Tools 总览 · DigitalScope Admin' },
    },
    {
      path: '/tools/usage',
      name: 'tools-usage',
      component: () => import('@/modules/tools/pages/ToolsUsagePage.vue'),
      meta: { title: 'Tools 工具用量 · DigitalScope Admin' },
    },
    {
      path: '/tools/errors',
      name: 'tools-errors',
      component: () => import('@/modules/tools/pages/ToolsErrorsPage.vue'),
      meta: { title: 'Tools 错误统计 · DigitalScope Admin' },
    },

    // ---- 平台公共能力 ----
    {
      path: '/users',
      name: 'users',
      component: () => import('@/pages/UsersPage.vue'),
      meta: { title: '用户 · DigitalScope Admin' },
    },
    {
      path: '/users/:id',
      name: 'user-detail',
      component: () => import('@/pages/UserDetailPage.vue'),
      meta: { title: '用户画像 · DigitalScope Admin' },
    },
    {
      path: '/audit',
      name: 'audit',
      component: () => import('@/pages/LogsPage.vue'),
      meta: { title: '审计日志 · DigitalScope Admin' },
    },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('@/pages/ConfigPage.vue'),
      meta: { title: '平台设置 · DigitalScope Admin' },
    },

    // ---- 系统 ----
    {
      path: '/system/monitoring',
      name: 'system-monitoring',
      component: () => import('@/pages/system/MonitoringPage.vue'),
      meta: { title: '系统监控 · DigitalScope Admin' },
    },

    // ---- 历史路径兼容（重定向，不静默失效） ----
    { path: '/projects', redirect: '/diagram/projects' },
    { path: '/analytics', redirect: '/diagram/analytics' },
    { path: '/logs', redirect: '/audit' },
    { path: '/config', redirect: '/settings' },

    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/pages/NotFoundPage.vue'),
      meta: { title: '页面未找到 · DigitalScope Admin' },
    },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

installRouteProgress(router)

/** 守卫：登录 + ADMIN 角色双重检查 */
router.beforeEach(async (to) => {
  const adminStore = useAdminUserStore()
  if (!adminStore.initialized) await adminStore.fetchMe()

  if (to.meta.public === true) return true

  if (!adminStore.isAdmin) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  return true
})

router.afterEach((to) => {
  const title = to.meta.title
  if (typeof title === 'string') document.title = title
})

export default router
