import { describe, expect, it } from 'vitest'

import { barWidth, buildDonutSegments, chartColor } from './chart-utils'

/** 图表几何纯函数（确定性——SSR/CSR 与重复渲染一致的前提） */
describe('chartColor', () => {
  it('六色板循环', () => {
    expect(chartColor(0)).toBe('var(--adm-chart-1)')
    expect(chartColor(5)).toBe('var(--adm-chart-6)')
    expect(chartColor(6)).toBe('var(--adm-chart-1)')
  })
})

describe('buildDonutSegments', () => {
  it('空数据/零值 → 空分段', () => {
    expect(buildDonutSegments([]).segments).toEqual([])
    expect(
      buildDonutSegments([
        { label: 'a', value: 0 },
        { label: 'b', value: 0 },
      ]).segments,
    ).toEqual([])
  })

  it('占比/弧长正确，尾部归并“其他”', () => {
    const data = [
      { label: 'er', value: 60 },
      { label: 'uml', value: 30 },
      { label: 'flow', value: 10 },
    ]
    const { segments, total } = buildDonutSegments(data, { maxSegments: 2 })
    expect(total).toBe(100)
    expect(segments.map((segment) => segment.label)).toEqual(['er', 'uml', '其他'])
    expect(segments[0]?.share).toBeCloseTo(0.6)
    expect(segments[2]?.value).toBe(10)
    // 弧长守恒：各段 dash 之和 = 周长
    const dashSum = segments.reduce(
      (sum, segment) => sum + Number(segment.dashArray.split(' ')[0]),
      0,
    )
    expect(dashSum).toBeCloseTo(2 * Math.PI * 42, 5)
  })
})

describe('barWidth', () => {
  it('相对最大值；零/极小值保 3% 可视占位', () => {
    expect(barWidth(50, 100)).toBe(50)
    expect(barWidth(0, 100)).toBe(3)
    expect(barWidth(1, 100000)).toBe(3)
    expect(barWidth(10, 0)).toBe(0)
  })
})
