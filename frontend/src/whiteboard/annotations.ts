import rough from 'roughjs'
import type { AnnotationElement, InkColor } from '@/types/lesson'
import type { Box, Point } from './layout'
import { centerOf } from './layout'

export interface AnnotationLabel extends Point {
  text: string
  anchor: 'start' | 'middle'
}

/** 一個標註畫成 SVG 時需要的資料 */
export interface AnnotationShape {
  id: string
  color: InkColor
  /** SVG path 的 d 屬性，依序畫出 */
  paths: string[]
  label?: AnnotationLabel
}

const generator = rough.generator()
const ARROW_GAP = 8
const ARROW_HEAD_LENGTH = 14
const ARROW_HEAD_ANGLE = (28 * Math.PI) / 180

/** 用 id 算出固定 seed，讓同一個標註每次重畫的手繪抖動都一樣 */
export function seedFromId(id: string): number {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return (Math.abs(hash) % 2_000_000) + 1
}

function toPaths(drawable: ReturnType<typeof generator.line>): string[] {
  return generator.toPaths(drawable).map((p) => p.d)
}

/** 從 box 中心往 toward 方向，與 box 邊界的交點，再往外推 gap */
export function edgePoint(box: Box, toward: Point, gap: number): Point {
  const c = centerOf(box)
  const dx = toward.x - c.x
  const dy = toward.y - c.y
  if (dx === 0 && dy === 0) return c
  const scale = Math.min(
    dx === 0 ? Infinity : box.width / 2 / Math.abs(dx),
    dy === 0 ? Infinity : box.height / 2 / Math.abs(dy),
  )
  const len = Math.hypot(dx, dy)
  return {
    x: c.x + dx * scale + (dx / len) * gap,
    y: c.y + dy * scale + (dy / len) * gap,
  }
}

function arrowShape(id: string, from: Box, to: Box, label?: string) {
  const options = { seed: seedFromId(id), roughness: 1.1, strokeWidth: 2 }
  const start = edgePoint(from, centerOf(to), ARROW_GAP)
  const end = edgePoint(to, centerOf(from), ARROW_GAP)
  const angle = Math.atan2(end.y - start.y, end.x - start.x)
  const head = (sign: 1 | -1) => ({
    x: end.x - ARROW_HEAD_LENGTH * Math.cos(angle + sign * ARROW_HEAD_ANGLE),
    y: end.y - ARROW_HEAD_LENGTH * Math.sin(angle + sign * ARROW_HEAD_ANGLE),
  })
  const left = head(1)
  const right = head(-1)

  const paths = [
    ...toPaths(generator.line(start.x, start.y, end.x, end.y, options)),
    ...toPaths(generator.line(end.x, end.y, left.x, left.y, options)),
    ...toPaths(generator.line(end.x, end.y, right.x, right.y, options)),
  ]

  let shapeLabel: AnnotationLabel | undefined
  if (label) {
    const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }
    const mostlyVertical = Math.abs(end.y - start.y) > Math.abs(end.x - start.x)
    shapeLabel = mostlyVertical
      ? { x: mid.x + 14, y: mid.y + 5, text: label, anchor: 'start' }
      : { x: mid.x, y: mid.y - 12, text: label, anchor: 'middle' }
  }
  return { paths, label: shapeLabel }
}

function markShape(id: string, kind: 'circle' | 'underline' | 'box', box: Box, label?: string) {
  const options = { seed: seedFromId(id), roughness: 1.3, strokeWidth: 2 }
  const c = centerOf(box)

  if (kind === 'circle') {
    const width = box.width + 32
    const height = box.height + 26
    return {
      paths: toPaths(generator.ellipse(c.x, c.y, width, height, options)),
      label: label
        ? ({ x: c.x + width / 2 + 10, y: c.y + 6, text: label, anchor: 'start' } as const)
        : undefined,
    }
  }

  if (kind === 'underline') {
    const y = box.y + box.height + 6
    return {
      paths: toPaths(generator.line(box.x - 4, y, box.x + box.width + 4, y, options)),
      label: label ? ({ x: c.x, y: y + 22, text: label, anchor: 'middle' } as const) : undefined,
    }
  }

  return {
    paths: toPaths(
      generator.rectangle(box.x - 8, box.y - 6, box.width + 16, box.height + 12, options),
    ),
    label: label
      ? ({ x: c.x, y: box.y + box.height + 28, text: label, anchor: 'middle' } as const)
      : undefined,
  }
}

/**
 * 依目標元素的實際位置算出標註圖形。
 * 找不到目標位置（尚未量測到）時回傳 null，由呼叫端略過。
 */
export function buildAnnotationShape(
  el: AnnotationElement,
  boxes: ReadonlyMap<string, Box>,
): AnnotationShape | null {
  const color = el.color ?? (el.kind === 'arrow' ? 'blue' : 'red')

  if (el.kind === 'arrow') {
    const from = boxes.get(el.from)
    const to = boxes.get(el.to)
    if (!from || !to) return null
    return { id: el.id, color, ...arrowShape(el.id, from, to, el.label) }
  }

  const target = boxes.get(el.target)
  if (!target) return null
  return { id: el.id, color, ...markShape(el.id, el.kind, target, el.label) }
}
