/**
 * 图表几何工具（纯函数，确定性输出）。
 * 色板消费 admin 主题令牌 --adm-chart-1..6（深浅双值，见 admin-theme.css）。
 */
export interface ChartDatum {
  label: string
  value: number
}

/** 六色板循环取色（第 7 项起回到 chart-1） */
export function chartColor(index: number): string {
  return `var(--adm-chart-${(index % 6) + 1})`
}

/** 环形图分段几何：value → stroke-dash 弧段（起点 12 点钟，顺时针） */
export interface DonutSegment {
  label: string
  value: number
  share: number
  color: string
  dashArray: string
  dashOffset: number
}

/** 半径 42（viewBox 100×100，描边 10）——周长约 263.9 */
const CIRCUMFERENCE = 2 * Math.PI * 42

export function buildDonutSegments(
  data: readonly ChartDatum[],
  options: { maxSegments?: number; otherLabel?: string } = {},
): { segments: DonutSegment[]; total: number } {
  const maxSegments = options.maxSegments ?? 6
  const otherLabel = options.otherLabel ?? '其他'
  const total = data.reduce((sum, item) => sum + item.value, 0)
  if (total <= 0 || data.length === 0) return { segments: [], total }

  const sorted = [...data].sort((a, b) => b.value - a.value)
  const head = sorted.slice(0, maxSegments)
  const tail = sorted.slice(maxSegments)
  const rows: ChartDatum[] = [...head]
  if (tail.length > 0) {
    rows.push({ label: otherLabel, value: tail.reduce((sum, item) => sum + item.value, 0) })
  }

  let offset = 0
  const segments = rows.map((row, index) => {
    const share = row.value / total
    const dash = share * CIRCUMFERENCE
    const segment: DonutSegment = {
      label: row.label,
      value: row.value,
      share,
      color: chartColor(index),
      dashArray: `${dash} ${CIRCUMFERENCE - dash}`,
      dashOffset: -offset,
    }
    offset += dash
    return segment
  })
  return { segments, total }
}

/** 横条宽度：相对最大值的百分比（最小可视宽度 3%，避免零值条完全隐形） */
export function barWidth(value: number, max: number): number {
  if (max <= 0) return 0
  return Math.max(3, Math.round((value / max) * 100))
}
