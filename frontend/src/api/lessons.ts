import type { Lesson, LessonLocale, LessonSubject } from '@/types/lesson'
import { LessonFormatError, parseLesson } from '@/whiteboard/parse'
import { ApiError, requestJson } from './http'

export type GeneratorMode = 'demo' | 'claude'

export interface DemoQuestion {
  question: string
  locale: LessonLocale
  subject: LessonSubject
}

/** 示範模式能回答的追問（顯示成建議問題） */
export interface DemoFollowUp {
  lessonQuestion: string
  stepId: string
  question: string
}

export interface ApiMeta {
  mode: GeneratorMode
  demoQuestions: DemoQuestion[]
  demoFollowUps: DemoFollowUp[]
}

function isDemoQuestion(value: unknown): value is DemoQuestion {
  if (typeof value !== 'object' || value === null) return false
  const { question, locale, subject } = value as Record<string, unknown>
  return (
    typeof question === 'string' &&
    (locale === 'zh-TW' || locale === 'en') &&
    (subject === 'math' || subject === 'english')
  )
}

function toDemoFollowUp(value: unknown): DemoFollowUp | null {
  if (typeof value !== 'object' || value === null) return null
  const { lesson_question, step_id, question } = value as Record<string, unknown>
  if (
    typeof lesson_question !== 'string' ||
    typeof step_id !== 'string' ||
    typeof question !== 'string'
  ) {
    return null
  }
  return { lessonQuestion: lesson_question, stepId: step_id, question }
}

export async function fetchMeta(signal?: AbortSignal): Promise<ApiMeta> {
  const body = (await requestJson('/api/meta', { signal })) as Record<string, unknown> | null
  const mode = body?.mode
  const questions = body?.demo_questions
  if ((mode !== 'demo' && mode !== 'claude') || !Array.isArray(questions)) {
    throw new ApiError('BAD_RESPONSE', 'Unexpected /api/meta response')
  }
  const followUps = Array.isArray(body?.demo_follow_ups) ? body.demo_follow_ups : []
  return {
    mode,
    demoQuestions: questions.filter(isDemoQuestion),
    demoFollowUps: followUps.map(toDemoFollowUp).filter((f) => f !== null),
  }
}

function toLesson(body: unknown): Lesson {
  try {
    return parseLesson(body)
  } catch (error) {
    if (error instanceof LessonFormatError) {
      throw new ApiError('BAD_RESPONSE', error.message)
    }
    throw error
  }
}

export async function generateLesson(
  question: string,
  locale: LessonLocale,
  signal?: AbortSignal,
): Promise<Lesson> {
  const body = await requestJson('/api/lessons/generate', {
    method: 'POST',
    body: JSON.stringify({ question, locale }),
    signal,
  })
  return toLesson(body)
}

/** 針對原課程的某一步追問，回傳一份新的短白板 */
export async function requestFollowUp(
  lesson: Lesson,
  stepId: string,
  question: string,
  locale: LessonLocale,
  signal?: AbortSignal,
): Promise<Lesson> {
  const body = await requestJson('/api/lessons/follow-up', {
    method: 'POST',
    body: JSON.stringify({ lesson, step_id: stepId, question, locale }),
    signal,
  })
  return toLesson(body)
}
