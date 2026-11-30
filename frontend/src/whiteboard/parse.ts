import type { BoardElement, Lesson, LessonStep } from '@/types/lesson'
import { validateLesson } from './validate'

/** 從後端拿到的資料不符合白板腳本格式 */
export class LessonFormatError extends Error {
  readonly problems: string[]

  constructor(problems: string[]) {
    super(`Invalid lesson: ${problems.slice(0, 3).join('; ')}`)
    this.name = 'LessonFormatError'
    this.problems = problems
  }
}

type Json = Record<string, unknown>

const LOCALES = ['zh-TW', 'en'] as const
const SUBJECTS = ['math', 'english'] as const
const COLORS = ['ink', 'blue', 'red', 'green'] as const
const SIZES = ['sm', 'md', 'lg'] as const
const MARK_KINDS = ['circle', 'underline', 'box'] as const

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isOneOf<T extends string>(options: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (options as readonly string[]).includes(value)
}

function isOptional<T>(value: unknown, check: (v: unknown) => v is T): boolean {
  return value === undefined || check(value)
}

const isInt = (v: unknown): v is number => Number.isInteger(v)
const isColor = (v: unknown) => isOneOf(COLORS, v)
const isSize = (v: unknown) => isOneOf(SIZES, v)

function isElement(el: unknown): el is BoardElement {
  if (!isObject(el) || !isString(el.id)) return false
  switch (el.kind) {
    case 'text':
      return (
        isString(el.content) &&
        isInt(el.row) &&
        isOptional(el.col, isInt) &&
        isOptional(el.size, isSize) &&
        isOptional(el.color, isColor)
      )
    case 'math':
      return (
        isString(el.latex) &&
        isInt(el.row) &&
        isOptional(el.col, isInt) &&
        isOptional(el.size, isSize) &&
        isOptional(el.color, isColor)
      )
    case 'arrow':
      return (
        isString(el.from) &&
        isString(el.to) &&
        isOptional(el.label, isString) &&
        isOptional(el.color, isColor)
      )
    default:
      return (
        isOneOf(MARK_KINDS, el.kind) &&
        isString(el.target) &&
        isOptional(el.label, isString) &&
        isOptional(el.color, isColor)
      )
  }
}

function isStep(step: unknown): step is LessonStep {
  return (
    isObject(step) &&
    isString(step.id) &&
    isString(step.narration) &&
    Array.isArray(step.elements) &&
    step.elements.every(isElement)
  )
}

/**
 * 執行期檢查：確認資料是合法的白板腳本，才交給播放器。
 * 結構不對或違反排版規則都會丟出 LessonFormatError。
 */
export function parseLesson(data: unknown): Lesson {
  if (
    !isObject(data) ||
    !isString(data.id) ||
    !isString(data.title) ||
    !isString(data.question) ||
    !isOneOf(LOCALES, data.locale) ||
    !isOneOf(SUBJECTS, data.subject) ||
    !Array.isArray(data.steps)
  ) {
    throw new LessonFormatError(['lesson fields are missing or have the wrong type'])
  }
  const badStep = data.steps.findIndex((step) => !isStep(step))
  if (badStep >= 0) throw new LessonFormatError([`step ${badStep + 1} has an invalid structure`])

  const lesson = data as unknown as Lesson
  const problems = validateLesson(lesson)
  if (problems.length > 0) throw new LessonFormatError(problems)
  return lesson
}
