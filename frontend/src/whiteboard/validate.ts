import type { Lesson } from '@/types/lesson'
import { isContentElement } from '@/types/lesson'
import { MAX_COL, MAX_ROW } from './layout'

function isIndexInRange(value: number, max: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= max
}

/**
 * 檢查腳本的參照關係與排版範圍：
 * - 步驟 id、元素 id 不重複
 * - 列、欄在白板範圍內，且同一格只放一個內容元素
 * - 標註只能指向「同一步或之前」已畫出的內容元素；箭頭兩端不可相同
 * 回傳錯誤訊息清單；空陣列代表通過。
 */
export function validateLesson(lesson: Lesson): string[] {
  const errors: string[] = []
  const seenStepIds = new Set<string>()
  const seenIds = new Set<string>()
  const contentIds = new Set<string>()
  const occupiedCells = new Map<string, string>()

  if (lesson.steps.length === 0) errors.push('lesson has no steps')

  for (const [stepIndex, step] of lesson.steps.entries()) {
    const where = `step ${stepIndex + 1}`
    if (seenStepIds.has(step.id)) errors.push(`${where}: duplicate step id "${step.id}"`)
    seenStepIds.add(step.id)

    for (const el of step.elements) {
      if (seenIds.has(el.id)) errors.push(`${where}: duplicate element id "${el.id}"`)
      seenIds.add(el.id)

      if (isContentElement(el)) {
        const col = el.col ?? 0
        if (!isIndexInRange(el.row, MAX_ROW)) {
          errors.push(`${where}: element "${el.id}" has invalid row`)
        }
        if (!isIndexInRange(col, MAX_COL)) {
          errors.push(`${where}: element "${el.id}" has invalid col`)
        }
        const cell = `${el.row}:${col}`
        const occupant = occupiedCells.get(cell)
        if (occupant) {
          errors.push(
            `${where}: element "${el.id}" overlaps "${occupant}" at row ${el.row}, col ${col}`,
          )
        } else {
          occupiedCells.set(cell, el.id)
        }
        contentIds.add(el.id)
        continue
      }

      if (el.kind === 'arrow' && el.from === el.to) {
        errors.push(`${where}: arrow "${el.id}" points to itself`)
      }

      const refs = el.kind === 'arrow' ? [el.from, el.to] : [el.target]
      for (const ref of refs) {
        if (!contentIds.has(ref)) {
          errors.push(`${where}: "${el.id}" refers to unknown or later element "${ref}"`)
        }
      }
    }
  }

  return errors
}
