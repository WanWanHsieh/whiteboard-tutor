import type { BoardElement, Lesson, LessonLocale, LessonStep } from '@/types/lesson'

/** 同一步裡，每個元素比前一個晚多久開始畫 */
export const ELEMENT_STAGGER_MS = 700
/** 單一元素的書寫／描繪動畫長度 */
export const ELEMENT_DRAW_MS = 600
/** 每一步最少停留時間 */
const MIN_STEP_MS = 2500
/** 粗估旁白每個字元的閱讀時間（中文一字較慢，英文以字母計） */
const READING_MS_PER_CHAR: Record<LessonLocale, number> = { 'zh-TW': 230, en: 65 }

/** 交給白板元件繪製的單一元素與其動畫設定 */
export interface DrawItem<T extends BoardElement = BoardElement> {
  element: T
  /** 是否為目前這一步新畫上的元素（要播放動畫） */
  animate: boolean
  /** 動畫延遲 */
  delayMs: number
}

export interface VisibleElement extends DrawItem {
  stepIndex: number
}

/** 播放到 stepIndex 時，白板上應該出現的所有元素（含之前步驟） */
export function visibleElements(lesson: Lesson, stepIndex: number): VisibleElement[] {
  const result: VisibleElement[] = []
  const last = Math.min(stepIndex, lesson.steps.length - 1)
  for (let i = 0; i <= last; i++) {
    const step = lesson.steps[i]
    if (!step) continue
    step.elements.forEach((element, order) => {
      const animate = i === stepIndex
      result.push({
        element,
        stepIndex: i,
        animate,
        delayMs: animate ? order * ELEMENT_STAGGER_MS : 0,
      })
    })
  }
  return result
}

/** 畫完這一步所有元素、再稍微停一下所需的時間 */
export function drawDurationMs(step: LessonStep): number {
  const drawing =
    step.elements.length === 0
      ? 0
      : (step.elements.length - 1) * ELEMENT_STAGGER_MS + ELEMENT_DRAW_MS
  return drawing + 800
}

/** 沒有語音時一步要停留多久：取「畫完所有元素」與「讀完旁白」較長者 */
export function stepDurationMs(step: LessonStep, locale: LessonLocale): number {
  const reading = step.narration.length * READING_MS_PER_CHAR[locale]
  return Math.max(MIN_STEP_MS, drawDurationMs(step), reading)
}
