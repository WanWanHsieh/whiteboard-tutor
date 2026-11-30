import { describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { ApiError } from '@/api/http'
import { mathLinearEquation } from '@/data/lessons/math-linear-equation'
import type { Lesson, LessonLocale } from '@/types/lesson'
import { useLessonGenerator } from './useLessonGenerator'

type Generate = (q: string, l: LessonLocale, signal?: AbortSignal) => Promise<Lesson>

function setup(generate: Generate) {
  const scope = effectScope()
  const api = scope.run(() => useLessonGenerator(generate))
  if (!api) throw new Error('not created')
  return { scope, api }
}

/** 直到 signal 被取消才 reject，模擬還在進行中的請求 */
function pendingUntilAborted(_q: string, _l: LessonLocale, signal?: AbortSignal) {
  return new Promise<Lesson>((_, reject) => {
    signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
  })
}

describe('useLessonGenerator', () => {
  it('returns the lesson and tracks pending state', async () => {
    const { api } = setup(() => Promise.resolve(mathLinearEquation))
    const promise = api.request('q', 'en')
    expect(api.pending.value).toBe(true)
    expect(await promise).toBe(mathLinearEquation)
    expect(api.pending.value).toBe(false)
    expect(api.errorCode.value).toBeNull()
  })

  it('exposes the API error code', async () => {
    const { api } = setup(() => Promise.reject(new ApiError('UNSUPPORTED_QUESTION', 'no')))
    expect(await api.request('q', 'en')).toBeNull()
    expect(api.errorCode.value).toBe('UNSUPPORTED_QUESTION')
    api.clearError()
    expect(api.errorCode.value).toBeNull()
  })

  it('cancels the previous request when a new one starts', async () => {
    const generate = vi.fn<Generate>(pendingUntilAborted)
    generate.mockImplementationOnce(pendingUntilAborted).mockResolvedValueOnce(mathLinearEquation)
    const { api } = setup(generate)

    const first = api.request('first', 'en')
    const second = api.request('second', 'en')

    expect(await first).toBeNull()
    expect(await second).toBe(mathLinearEquation)
    expect(api.errorCode.value).toBeNull()
    expect(api.pending.value).toBe(false)
  })

  it('gives up with a timeout error', async () => {
    vi.useFakeTimers()
    try {
      const scope = effectScope()
      const api = scope.run(() => useLessonGenerator(pendingUntilAborted, 1000))!
      const promise = api.request('q', 'en')
      vi.advanceTimersByTime(1000)
      expect(await promise).toBeNull()
      expect(api.errorCode.value).toBe('TIMEOUT')
      expect(api.pending.value).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('aborts the request when its scope is disposed', async () => {
    const { api, scope } = setup(pendingUntilAborted)
    const promise = api.request('q', 'en')
    scope.stop()
    expect(await promise).toBeNull()
    expect(api.errorCode.value).toBeNull()
  })
})
