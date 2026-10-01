/**
 * Admin 主题系统（本轮重设计）：深色/浅色双主题 + CSS 变量精心配色。
 *
 * 配色原则：
 * - 深色 = 深靛蓝底 + 高对比文字 + 蓝紫品牌色 + 琥珀/翠绿状态色
 * - 浅色 = 暖灰白底 + 墨色文字 + 同一品牌色系但降饱和度
 * - 两套主题共用同一组语义 token，页面代码零修改
 */

export type AdminTheme = 'dark' | 'light'

const STORAGE_KEY = 'dsl-admin-theme'

export function detectPreferredTheme(): AdminTheme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'dark' || stored === 'light') return stored
  } catch {
    /* storage 不可用 */
  }
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches) {
    return 'light'
  }
  return 'dark'
}

export function applyTheme(theme: AdminTheme): void {
  const root = document.documentElement
  root.setAttribute('data-admin-theme', theme)
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    /* ignore */
  }
}

export function toggleTheme(): AdminTheme {
  const current =
    document.documentElement.getAttribute('data-admin-theme') === 'light' ? 'light' : 'dark'
  const next: AdminTheme = current === 'dark' ? 'light' : 'dark'
  applyTheme(next)
  return next
}
