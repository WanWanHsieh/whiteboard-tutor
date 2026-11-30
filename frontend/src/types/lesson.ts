/**
 * 白板腳本（Lesson Script）格式。
 *
 * AI 不直接輸出座標，只給「第幾列、第幾欄」與「要標註哪個元素」，
 * 實際座標由前端排版引擎（whiteboard/layout.ts）計算，避免元素重疊。
 * 後端會用相同結構的 Pydantic model 驗證 AI 輸出。
 */

export type LessonLocale = 'zh-TW' | 'en'
export type LessonSubject = 'math' | 'english'

export type InkColor = 'ink' | 'blue' | 'red' | 'green'
export type TextSize = 'sm' | 'md' | 'lg'

interface PlacedElement {
  id: string
  /** 第幾列（0 起算），每列固定高度 */
  row: number
  /** 第幾欄（0 起算），預設 0 */
  col?: number
  color?: InkColor
}

/** 一般文字：題目、說明、單字、音標 */
export interface TextElement extends PlacedElement {
  kind: 'text'
  content: string
  size?: TextSize
}

/** 數學式（KaTeX） */
export interface MathElement extends PlacedElement {
  kind: 'math'
  latex: string
  size?: TextSize
}

/** 從一個元素指向另一個元素的箭頭，可附說明 */
export interface ArrowElement {
  id: string
  kind: 'arrow'
  from: string
  to: string
  label?: string
  color?: InkColor
}

/** 標註既有元素：圈起來、畫底線、框起來（可加標籤，例如「主詞」） */
export interface MarkElement {
  id: string
  kind: 'circle' | 'underline' | 'box'
  target: string
  label?: string
  color?: InkColor
}

export type ContentElement = TextElement | MathElement
export type AnnotationElement = ArrowElement | MarkElement
export type BoardElement = ContentElement | AnnotationElement

export interface LessonStep {
  id: string
  /** 這一步的旁白（字幕與語音） */
  narration: string
  /** 這一步要依序畫出的元素 */
  elements: BoardElement[]
}

export interface Lesson {
  id: string
  title: string
  locale: LessonLocale
  subject: LessonSubject
  question: string
  steps: LessonStep[]
}

export function isContentElement(el: BoardElement): el is ContentElement {
  return el.kind === 'text' || el.kind === 'math'
}
