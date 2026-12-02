import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, shallowRef } from 'vue'
import { englishPresentPerfect } from '@/data/lessons/english-present-perfect'
import { mathLinearEquation } from '@/data/lessons/math-linear-equation'
import type { Lesson } from '@/types/lesson'
import { drawDurationMs, stepDurationMs } from '@/whiteboard/playback'
import { useLessonPlayer } from './useLessonPlayer'
import type { Narrator } from './useSpeech'

/** 假的朗讀器：記錄念了什麼，由測試決定何時念完 */
function fakeNarrator(on = true) {
  const enabled = shallowRef(on)
  const spoken: string[] = []
  let finish: (() => void) | null = null
  const narrator: Narrator = {
    enabled,
    speak: (text) => {
      spoken.push(text)
      return new Promise<void>((resolve) => {
        finish = resolve
      })
    },
    stop: vi.fn(() => {
      finish?.()
      finish = null
    }),
  }
  return { narrator, enabled, spoken, finishSpeaking: () => finish?.() }
}

function setup(lesson: Lesson = mathLinearEquation) {
  const source = shallowRef(lesson)
  const scope = effectScope()
  const player = scope.run(() => useLessonPlayer(source))
  if (!player) throw new Error('player not created')
  return { source, scope, player }
}

describe('useLessonPlayer', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('starts with an empty board', () => {
    const { player } = setup()
    expect(player.stepIndex.value).toBe(-1)
    expect(player.elements.value).toEqual([])
    expect(player.currentStep.value).toBeNull()
  })

  it('shows earlier steps without animation and animates the current step', () => {
    const { player } = setup()
    player.next()
    player.next()
    const elements = player.elements.value
    expect(elements.filter((e) => e.stepIndex === 0).every((e) => !e.animate)).toBe(true)
    const current = elements.filter((e) => e.stepIndex === 1)
    expect(current.every((e) => e.animate)).toBe(true)
    expect(current.map((e) => e.delayMs)).toEqual([0, 700])
  })

  it('auto-advances while playing and stops at the last step', async () => {
    const { player } = setup()
    player.play()
    expect(player.stepIndex.value).toBe(0)

    for (const step of mathLinearEquation.steps) {
      await nextTick()
      vi.advanceTimersByTime(stepDurationMs(step, 'zh-TW'))
    }
    await nextTick()
    expect(player.stepIndex.value).toBe(mathLinearEquation.steps.length - 1)
    expect(player.isPlaying.value).toBe(false)
    expect(player.isAtEnd.value).toBe(true)
  })

  it('stops auto-play when the user selects a step', async () => {
    const { player } = setup()
    player.play()
    player.select(3)
    await nextTick()
    vi.advanceTimersByTime(60_000)
    expect(player.stepIndex.value).toBe(3)
    expect(player.isPlaying.value).toBe(false)
  })

  it('replays from the first step when play is pressed at the end', () => {
    const { player } = setup()
    player.select(mathLinearEquation.steps.length - 1)
    player.play()
    expect(player.stepIndex.value).toBe(0)
    expect(player.isPlaying.value).toBe(true)
  })

  it('resets when the lesson changes', async () => {
    const { player, source } = setup()
    player.play()
    source.value = englishPresentPerfect
    await nextTick()
    expect(player.stepIndex.value).toBe(-1)
    expect(player.isPlaying.value).toBe(false)
  })

  it('does nothing when playing a lesson without steps', () => {
    const { player } = setup({ ...mathLinearEquation, steps: [] })
    player.play()
    expect(player.isPlaying.value).toBe(false)
    expect(player.stepIndex.value).toBe(-1)
  })

  it('resets when a regenerated lesson reuses the same id', async () => {
    const { player, source } = setup()
    player.select(3)
    source.value = { ...mathLinearEquation, steps: mathLinearEquation.steps.slice(0, 2) }
    await nextTick()
    expect(player.stepIndex.value).toBe(-1)
  })

  it('clears pending timers when its scope is disposed', async () => {
    const { player, scope } = setup()
    player.play()
    await nextTick()
    scope.stop()
    vi.advanceTimersByTime(60_000)
    expect(player.stepIndex.value).toBe(0)
  })

  describe('with narration', () => {
    function setupWithNarrator(on = true) {
      const fake = fakeNarrator(on)
      const scope = effectScope()
      const player = scope.run(() =>
        useLessonPlayer(shallowRef(mathLinearEquation), { narrator: fake.narrator }),
      )
      if (!player) throw new Error('player not created')
      return { ...fake, player, scope }
    }

    it('reads each step and waits for the narration before moving on', async () => {
      const { player, spoken, finishSpeaking } = setupWithNarrator()
      player.play()
      await nextTick()
      expect(spoken).toEqual([mathLinearEquation.steps[0]?.narration])

      // 畫完了但還沒念完：不前進
      await vi.advanceTimersByTimeAsync(60_000)
      expect(player.stepIndex.value).toBe(0)

      finishSpeaking()
      await vi.advanceTimersByTimeAsync(0)
      expect(player.stepIndex.value).toBe(1)
      expect(spoken).toHaveLength(2)
    })

    it('still waits for the drawing when the narration ends early', async () => {
      const { player, finishSpeaking } = setupWithNarrator()
      player.play()
      await nextTick()
      finishSpeaking()
      const step = mathLinearEquation.steps[0]
      if (!step) throw new Error('missing step')
      await vi.advanceTimersByTimeAsync(drawDurationMs(step) - 1)
      expect(player.stepIndex.value).toBe(0)
      await vi.advanceTimersByTimeAsync(1)
      expect(player.stepIndex.value).toBe(1)
    })

    it('stops speaking on pause and reads the step again on resume', async () => {
      const { player, narrator, spoken } = setupWithNarrator()
      player.play()
      await nextTick()
      player.pause()
      expect(narrator.stop).toHaveBeenCalled()
      player.play()
      expect(spoken).toEqual([
        mathLinearEquation.steps[0]?.narration,
        mathLinearEquation.steps[0]?.narration,
      ])
    })

    it('reads a step the user selects while paused', () => {
      const { player, spoken } = setupWithNarrator()
      player.select(2)
      expect(spoken).toEqual([mathLinearEquation.steps[2]?.narration])
    })

    it('stays silent and uses reading time when narration is off', async () => {
      const { player, spoken } = setupWithNarrator(false)
      player.play()
      await nextTick()
      expect(spoken).toEqual([])
      const step = mathLinearEquation.steps[0]
      if (!step) throw new Error('missing step')
      await vi.advanceTimersByTimeAsync(stepDurationMs(step, 'zh-TW'))
      expect(player.stepIndex.value).toBe(1)
    })
  })
})
