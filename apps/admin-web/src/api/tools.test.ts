import { describe, expect, it, vi } from 'vitest'
vi.mock('.', () => ({ api: {} }))
import { toolLabel } from './tools'

describe('tools manifest labels', () => {
  it('uses a newly registered name without maintaining another product list', () => {
    expect(
      toolLabel('new-tool', {
        version: 'test',
        buildTime: '2026-10-07',
        count: 1,
        tools: [{ slug: 'new-tool', nameZh: '新增工具', nameEn: 'New tool', category: 'test' }],
      }),
    ).toBe('新增工具')
    expect(toolLabel('retired', null)).toBe('retired（历史或未登记）')
    expect(toolLabel('home', null)).toBe('首页')
  })
})
