import { onScopeDispose, readonly, shallowRef } from 'vue'
import { ApiError, type ApiErrorCode } from '@/api/http'
import { generateLesson } from '@/api/lessons'
import type { Lesson, LessonLocale } from '@/types/lesson'

type GenerateFn = typeof generateLesson

/** 前端最長等待時間：比後端的總期限（150 秒）長一點，讓後端先回覆逾時錯誤 */
export const GENERATE_TIMEOUT_MS = 180_000

export type GeneratorErrorCode = ApiErrorCode | 'TIMEOUT'

/**
 * 向後端要一份白板腳本的共用流程：同時間只保留一個請求，再次送出會取消上一個；
 * 有逾時；元件卸載時也會取消。
 */
export function useLessonRequest(timeoutMs: number = GENERATE_TIMEOUT_MS) {
  const pending = shallowRef(false)
  const errorCode = shallowRef<GeneratorErrorCode | null>(null)
  let controller: AbortController | null = null

  async function run(task: (signal: AbortSignal) => Promise<Lesson>): Promise<Lesson | null> {
    controller?.abort()
    const current = new AbortController()
    controller = current
    pending.value = true
    errorCode.value = null

    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      current.abort()
    }, timeoutMs)

    try {
      return await task(current.signal)
    } catch (error) {
      if (timedOut) errorCode.value = 'TIMEOUT'
      else if (!current.signal.aborted) {
        errorCode.value = error instanceof ApiError ? error.code : 'INTERNAL_ERROR'
      }
      return null
    } finally {
      clearTimeout(timer)
      if (controller === current) {
        pending.value = false
        controller = null
      }
    }
  }

  /** 取消進行中的請求（不顯示錯誤） */
  function cancel() {
    controller?.abort()
  }

  function clearError() {
    errorCode.value = null
  }

  onScopeDispose(cancel)

  return {
    pending: readonly(pending),
    errorCode: readonly(errorCode),
    run,
    cancel,
    clearError,
  }
}

/** 依問題產生一堂新課程 */
export function useLessonGenerator(
  generate: GenerateFn = generateLesson,
  timeoutMs: number = GENERATE_TIMEOUT_MS,
) {
  const { pending, errorCode, run, cancel, clearError } = useLessonRequest(timeoutMs)

  function request(question: string, locale: LessonLocale): Promise<Lesson | null> {
    return run((signal) => generate(question, locale, signal))
  }

  return { pending, errorCode, request, cancel, clearError }
}
