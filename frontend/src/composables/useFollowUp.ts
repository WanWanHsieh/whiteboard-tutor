import { computed, shallowRef } from 'vue'
import { requestFollowUp } from '@/api/lessons'
import type { Lesson } from '@/types/lesson'
import { GENERATE_TIMEOUT_MS, useLessonRequest } from './useLessonGenerator'

type FollowUpFn = typeof requestFollowUp

export interface ActiveFollowUp {
  /** 追問得到的短白板 */
  lesson: Lesson
  /** 是從原課程的第幾步追問的（返回時回到這一步） */
  stepIndex: number
}

/**
 * 「點某一步追問」：送出原課程與步驟，拿到新的短白板。
 * 一次只追問一層：active 不為 null 時，畫面顯示的是追問白板。
 */
export function useFollowUp(
  ask: FollowUpFn = requestFollowUp,
  timeoutMs: number = GENERATE_TIMEOUT_MS,
) {
  const { pending, errorCode, run, cancel, clearError } = useLessonRequest(timeoutMs)
  const active = shallowRef<ActiveFollowUp | null>(null)

  /** 成功時回傳 true，並切換到追問白板；失敗時錯誤放在 errorCode */
  async function submit(root: Lesson, stepIndex: number, question: string): Promise<boolean> {
    const step = root.steps[stepIndex]
    if (!step) return false
    const lesson = await run((signal) => ask(root, step.id, question, root.locale, signal))
    if (!lesson) return false
    active.value = { lesson, stepIndex }
    return true
  }

  /** 回到原課程，並取消還在進行的追問 */
  function close() {
    cancel()
    active.value = null
  }

  return {
    active: computed(() => active.value),
    pending,
    errorCode,
    submit,
    close,
    clearError,
  }
}
