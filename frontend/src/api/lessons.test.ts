import { afterEach, describe, expect, it, vi } from 'vitest'
import { mathLinearEquation } from '@/data/lessons/math-linear-equation'
import { ApiError } from './http'
import { fetchMeta, generateLesson, requestFollowUp } from './lessons'

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
  vi.stubGlobal('fetch', fn)
  return fn
}

afterEach(() => vi.unstubAllGlobals())

describe('generateLesson', () => {
  it('posts the question and returns a parsed lesson', async () => {
    const fetchFn = mockFetch(200, mathLinearEquation)
    const lesson = await generateLesson('2x + 3 = 11?', 'zh-TW')
    expect(lesson.id).toBe(mathLinearEquation.id)
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/lessons/generate')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({ question: '2x + 3 = 11?', locale: 'zh-TW' })
  })

  it('maps backend error codes', async () => {
    mockFetch(422, { error: { code: 'DEMO_QUESTION_NOT_FOUND', message: 'x' } })
    await expect(generateLesson('q', 'en')).rejects.toMatchObject({
      code: 'DEMO_QUESTION_NOT_FOUND',
      status: 422,
    })
  })

  it('maps the rate limit error', async () => {
    mockFetch(429, { error: { code: 'RATE_LIMITED', message: 'x' } })
    await expect(generateLesson('q', 'en')).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      status: 429,
    })
  })

  it('treats unknown error bodies as internal errors', async () => {
    mockFetch(500, { detail: 'boom' })
    await expect(generateLesson('q', 'en')).rejects.toMatchObject({ code: 'INTERNAL_ERROR' })
  })

  it('reports network failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(generateLesson('q', 'en')).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
  })

  it('rejects malformed lessons from the server', async () => {
    mockFetch(200, { ...mathLinearEquation, steps: 'nope' })
    const error = await generateLesson('q', 'en').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).code).toBe('BAD_RESPONSE')
  })
})

describe('fetchMeta', () => {
  it('maps snake_case fields and drops invalid questions', async () => {
    mockFetch(200, {
      mode: 'demo',
      demo_questions: [
        { question: 'a or an?', locale: 'en', subject: 'english' },
        { question: 'no subject', locale: 'en' },
        { question: 1 },
      ],
    })
    expect(await fetchMeta()).toEqual({
      mode: 'demo',
      demoQuestions: [{ question: 'a or an?', locale: 'en', subject: 'english' }],
      demoFollowUps: [],
    })
  })

  it('maps demo follow-ups and drops invalid ones', async () => {
    mockFetch(200, {
      mode: 'claude',
      demo_questions: [],
      demo_follow_ups: [
        { lesson_question: 'L', step_id: 's1', question: 'Why?' },
        { step_id: 's2' },
      ],
    })
    expect((await fetchMeta()).demoFollowUps).toEqual([
      { lessonQuestion: 'L', stepId: 's1', question: 'Why?' },
    ])
  })
})

describe('requestFollowUp', () => {
  it('posts the original lesson, step and question', async () => {
    const fetchFn = mockFetch(200, { ...mathLinearEquation, id: 'followup-1' })
    const lesson = await requestFollowUp(mathLinearEquation, 's2', 'Why?', 'zh-TW')
    expect(lesson.id).toBe('followup-1')
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/lessons/follow-up')
    expect(JSON.parse(init.body as string)).toEqual({
      lesson: JSON.parse(JSON.stringify(mathLinearEquation)),
      step_id: 's2',
      question: 'Why?',
      locale: 'zh-TW',
    })
  })

  it('rejects malformed follow-up lessons', async () => {
    mockFetch(200, { steps: [] })
    await expect(requestFollowUp(mathLinearEquation, 's1', 'q', 'en')).rejects.toMatchObject({
      code: 'BAD_RESPONSE',
    })
  })
})
