/**
 * 登录后跳转目标解析（RC05-J）。
 *
 * 路由守卫写入 `?redirect=<fullPath>`；登录成功必须遵守。
 * 仅接受站内相对路径：以单个 `/` 开头，且不以 `//`、`/\` 开头
 * （协议相对 URL 与反斜杠变体均拒绝），其余一律回退 `/`。
 */
export function resolveLoginRedirect(target: unknown): string {
  if (typeof target !== 'string') return '/'
  if (!target.startsWith('/')) return '/'
  if (target.startsWith('//') || target.startsWith('/\\')) return '/'
  return target
}
