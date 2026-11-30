import type { Lesson, LessonLocale } from '@/types/lesson'
import { LessonFormatError, parseLesson } from '@/whiteboard/parse'
import { ApiError, requestJson } from './http'

export type GeneratorMode = 'demo' | 'claude'

export interface DemoQuestion {
  question: string
  locale: LessonLocale
}

export interface ApiMeta {
  mode: GeneratorMode
  demoQuestions: DemoQuestion[]
}

function isDemoQuestion(value: unknown): value is DemoQuestion {
  if (typeof value !== 'object' || value === null) return false
  const { question, locale } = value as Record<string, unknown>
  return typeof question === 'string' && (locale === 'zh-TW' || locale === 'en')
}

export async function fetchMeta(signal?: AbortSignal): Promise<ApiMeta> {
  const body = (await requestJson('/api/meta', { signal })) as Record<string, unknown> | null
  const mode = body?.mode
  const questions = body?.demo_questions
  if ((mode !== 'demo' && mode !== 'claude') || !Array.isArray(questions)) {
    throw new ApiError('BAD_RESPONSE', 'Unexpected /api/meta response')
  }
  return { mode, demoQuestions: questions.filter(isDemoQuestion) }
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
  try {
    return parseLesson(body)
  } catch (error) {
    if (error instanceof LessonFormatError) {
      throw new ApiError('BAD_RESPONSE', error.message)
    }
    throw error
  }
}
