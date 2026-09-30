import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

/**
 * ADR-018 防回归：public/config.js 随静态产物部署（one-artifact 模型），
 * 入库内容必须是生产规范值——本地评审的 localhost 覆盖只允许存在于
 * 工作区（open-local-review.ps1 负责写回），一旦提交即 P0（历史事故：
 * c211a37 曾把 localhost:3010 提交入库，导致生产 Admin API 全部指向本机）。
 */

const configText = readFileSync(
  fileURLToPath(new URL('../public/config.js', import.meta.url)),
  'utf8',
)

function entry(key: string): string | null {
  const match = configText.match(new RegExp(`${key}:\\s*'([^']+)'`))
  return match?.[1] ?? null
}

describe('config.js 生产规范值（ADR-018 防误提交）', () => {
  it('apiBaseUrl 必须是生产 API 域，禁止 localhost/内网覆盖值入库', () => {
    const apiBaseUrl = entry('apiBaseUrl')
    expect(apiBaseUrl).toBe('https://api.digitalscopelab.com')
    expect(apiBaseUrl).not.toMatch(/localhost|127\.0\.0\.1/)
  })

  it('environment 与 siteUrl 保持生产态', () => {
    expect(entry('environment')).toBe('production')
    expect(entry('siteUrl')).toBe('https://admin.digitalscopelab.com')
  })
})
