import type { ContentElement, Lesson } from '@/types/lesson'
import { isContentElement } from '@/types/lesson'

/** 白板邏輯尺寸（px）；畫面上再依容器寬度等比縮放 */
export const BOARD_WIDTH = 960
export const BOARD_MIN_HEIGHT = 600
export const BOARD_PADDING = 48
export const ROW_HEIGHT = 76
export const COL_WIDTH = 288
/** 可用的最大欄號（0 起算）：白板寬度內可放 3 欄 */
export const MAX_COL = Math.floor((BOARD_WIDTH - BOARD_PADDING * 2) / COL_WIDTH) - 1
/** 可用的最大列號，避免異常腳本把白板撐到極高 */
export const MAX_ROW = 19

export interface Point {
  x: number
  y: number
}

export interface Box extends Point {
  width: number
  height: number
}

/** 依列、欄算出內容元素的左上角位置 */
export function positionOf(el: Pick<ContentElement, 'row' | 'col'>): Point {
  return {
    x: BOARD_PADDING + (el.col ?? 0) * COL_WIDTH,
    y: BOARD_PADDING + el.row * ROW_HEIGHT,
  }
}

/** 白板高度：至少 BOARD_MIN_HEIGHT，內容列數多時往下延伸 */
export function boardHeightFor(lesson: Lesson): number {
  let maxRow = 0
  for (const step of lesson.steps) {
    for (const el of step.elements) {
      if (isContentElement(el)) maxRow = Math.max(maxRow, el.row)
    }
  }
  return Math.max(BOARD_MIN_HEIGHT, BOARD_PADDING * 2 + (maxRow + 1) * ROW_HEIGHT)
}

export function centerOf(box: Box): Point {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
