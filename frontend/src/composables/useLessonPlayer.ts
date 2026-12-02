import { computed, readonly, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { Lesson } from '@/types/lesson'
import { drawDurationMs, stepDurationMs, visibleElements } from '@/whiteboard/playback'
import type { Narrator } from './useSpeech'

export interface LessonPlayerOptions {
  /** 有朗讀時，自動播放會等這一步的旁白念完才前進 */
  narrator?: Narrator
}

/**
 * 白板播放狀態：目前第幾步、是否自動播放。
 * stepIndex = -1 代表白板還是空的（尚未開始）。
 */
export function useLessonPlayer(
  lessonSource: MaybeRefOrGetter<Lesson>,
  { narrator }: LessonPlayerOptions = {},
) {
  const lesson = computed(() => toValue(lessonSource))
  const stepIndex = shallowRef(-1)
  const isPlaying = shallowRef(false)

  const stepCount = computed(() => lesson.value.steps.length)
  const lastIndex = computed(() => stepCount.value - 1)
  const currentStep = computed(() => lesson.value.steps[stepIndex.value] ?? null)
  const isAtEnd = computed(() => stepIndex.value >= lastIndex.value)
  const elements = computed(() => visibleElements(lesson.value, stepIndex.value))

  const isNarrating = () => narrator?.enabled.value === true

  // 目前這一步旁白念完的時間點；沒有朗讀時立即完成
  let narrationDone: Promise<void> = Promise.resolve()

  function narrateCurrent() {
    narrator?.stop()
    const step = currentStep.value
    narrationDone =
      narrator && step && isNarrating()
        ? narrator.speak(step.narration, lesson.value.locale)
        : Promise.resolve()
  }

  function goTo(index: number) {
    stepIndex.value = Math.min(Math.max(index, -1), lastIndex.value)
  }

  function next() {
    if (!isAtEnd.value) goTo(stepIndex.value + 1)
  }

  function prev() {
    isPlaying.value = false
    goTo(stepIndex.value - 1)
  }

  /** 使用者手動跳到某一步：停止自動播放，避免畫面被搶走 */
  function select(index: number) {
    isPlaying.value = false
    goTo(index)
  }

  function play() {
    if (stepCount.value === 0) return
    if (isAtEnd.value) goTo(-1)
    isPlaying.value = true
    if (stepIndex.value === -1) next()
    // 從暫停處繼續：重新念這一步
    else narrateCurrent()
  }

  function pause() {
    isPlaying.value = false
    narrator?.stop()
  }

  // 換到哪一步就念哪一步（同步執行，讓下面的自動播放拿到這一步的 narrationDone）
  watch(stepIndex, narrateCurrent, { flush: 'sync' })

  function advance() {
    if (isAtEnd.value) isPlaying.value = false
    else next()
  }

  // 自動播放：畫完並念完（或停留足夠時間）後前進；到最後一步就停止
  watch([stepIndex, isPlaying], ([index, playing], _prev, onCleanup) => {
    const step = lesson.value.steps[index]
    if (!playing || !step) return

    if (!isNarrating()) {
      const timer = setTimeout(advance, stepDurationMs(step, lesson.value.locale))
      onCleanup(() => clearTimeout(timer))
      return
    }

    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const drawn = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, drawDurationMs(step))
    })
    void Promise.all([drawn, narrationDone]).then(() => {
      // 暫停或換步會觸發 cleanup；再檢查一次狀態，不只靠 microtask 的先後順序
      if (!cancelled && isPlaying.value && stepIndex.value === index) advance()
    })
    onCleanup(() => {
      cancelled = true
      clearTimeout(timer)
    })
  })

  // 換課程時重置：看物件本身而非 id，AI 重新產生的課程即使沿用 id 也會重置
  watch(lesson, () => {
    isPlaying.value = false
    stepIndex.value = -1
    narrator?.stop()
  })

  return {
    stepIndex: readonly(stepIndex),
    isPlaying: readonly(isPlaying),
    stepCount,
    currentStep,
    isAtEnd,
    elements,
    play,
    pause,
    next,
    prev,
    select,
  }
}
