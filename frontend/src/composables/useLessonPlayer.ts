import { computed, readonly, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { Lesson } from '@/types/lesson'
import { stepDurationMs, visibleElements } from '@/whiteboard/playback'

/**
 * 白板播放狀態：目前第幾步、是否自動播放。
 * stepIndex = -1 代表白板還是空的（尚未開始）。
 */
export function useLessonPlayer(lessonSource: MaybeRefOrGetter<Lesson>) {
  const lesson = computed(() => toValue(lessonSource))
  const stepIndex = shallowRef(-1)
  const isPlaying = shallowRef(false)

  const stepCount = computed(() => lesson.value.steps.length)
  const lastIndex = computed(() => stepCount.value - 1)
  const currentStep = computed(() => lesson.value.steps[stepIndex.value] ?? null)
  const isAtEnd = computed(() => stepIndex.value >= lastIndex.value)
  const elements = computed(() => visibleElements(lesson.value, stepIndex.value))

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
  }

  function pause() {
    isPlaying.value = false
  }

  // 自動播放：停留一步的時間後前進；到最後一步就停止
  watch([stepIndex, isPlaying], ([index, playing], _prev, onCleanup) => {
    const step = lesson.value.steps[index]
    if (!playing || !step) return
    const timer = setTimeout(
      () => {
        if (isAtEnd.value) isPlaying.value = false
        else next()
      },
      stepDurationMs(step, lesson.value.locale),
    )
    onCleanup(() => clearTimeout(timer))
  })

  // 換課程時重置：看物件本身而非 id，AI 重新產生的課程即使沿用 id 也會重置
  watch(lesson, () => {
    isPlaying.value = false
    stepIndex.value = -1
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
