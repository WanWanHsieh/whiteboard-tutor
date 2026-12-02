import { describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { ApiError } from '@/api/http'
import type { requestFollowUp } from '@/api/lessons'
import { englishPresentPerfect } from '@/data/lessons/english-present-perfect'
import { mathLinearEquation } from '@/data/lessons/math-linear-equation'
import type { Lesson } from '@/types/lesson'
import { useFollowUp } from './useFollowUp'

type Ask = typeof requestFollowUp

function setup(ask: Ask) {
  const scope = effectScope()
  const api = scope.run(() => useFollowUp(ask))
  if (!api) throw new Error('not created')
  return { scope, api }
}

const followUpLesson: Lesson = { ...englishPresentPerfect, id: 'followup-1', question: 'Why?' }

describe('useFollowUp', () => {
  it('sends the step id and lesson locale, then shows the follow-up board', async () => {
    const ask = vi.fn<Ask>().mockResolvedValue(followUpLesson)
    const { api } = setup(ask)

    expect(await api.submit(mathLinearEquation, 1, 'Why?')).toBe(true)

    expect(ask).toHaveBeenCalledWith(
      mathLinearEquation,
      's2',
      'Why?',
      'zh-TW',
      expect.any(AbortSignal),
    )
    expect(api.active.value).toEqual({ lesson: followUpLesson, stepIndex: 1 })
  })

  it('keeps the original lesson and exposes the error when it fails', async () => {
    const { api } = setup(() => Promise.reject(new ApiError('DEMO_QUESTION_NOT_FOUND', 'no')))
    expect(await api.submit(mathLinearEquation, 0, 'q')).toBe(false)
    expect(api.active.value).toBeNull()
    expect(api.errorCode.value).toBe('DEMO_QUESTION_NOT_FOUND')
  })

  it('ignores a step index outside the lesson', async () => {
    const ask = vi.fn<Ask>()
    const { api } = setup(ask)
    expect(await api.submit(mathLinearEquation, 99, 'q')).toBe(false)
    expect(ask).not.toHaveBeenCalled()
  })

  it('closing cancels a pending request without an error', async () => {
    const ask: Ask = (_l, _s, _q, _loc, signal) =>
      new Promise((_, reject) => {
        signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      })
    const { api } = setup(ask)
    const result = api.submit(mathLinearEquation, 0, 'q')
    expect(api.pending.value).toBe(true)
    api.close()
    expect(await result).toBe(false)
    expect(api.pending.value).toBe(false)
    expect(api.errorCode.value).toBeNull()
    expect(api.active.value).toBeNull()
  })

  it('returns to the original lesson on close', async () => {
    const { api } = setup(() => Promise.resolve(followUpLesson))
    await api.submit(mathLinearEquation, 2, 'q')
    api.close()
    expect(api.active.value).toBeNull()
  })
})
