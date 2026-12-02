import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { pickVoice, useSpeech } from './useSpeech'

class FakeUtterance {
  lang = ''
  rate = 1
  voice: unknown = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  text: string
  constructor(text: string) {
    this.text = text
  }
}

function fakeSynth(voices: Partial<SpeechSynthesisVoice>[] = []) {
  const spoken: FakeUtterance[] = []
  const synth = {
    speak: vi.fn((u: FakeUtterance) => spoken.push(u)),
    cancel: vi.fn(() => {
      spoken.forEach((u) => u.onerror?.())
    }),
    getVoices: () => voices as SpeechSynthesisVoice[],
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }
  return { synth: synth as unknown as SpeechSynthesis, spoken, raw: synth }
}

function setup(synth: SpeechSynthesis | undefined) {
  const scope = effectScope()
  const speech = scope.run(() => useSpeech(synth))
  if (!speech) throw new Error('speech not created')
  return { speech, scope }
}

const voice = (lang: string, name = lang) => ({ lang, name }) as SpeechSynthesisVoice

describe('pickVoice', () => {
  it('prefers an exact Taiwan Mandarin voice', () => {
    const voices = [voice('zh-CN'), voice('zh_TW', 'tw'), voice('en-US')]
    expect(pickVoice(voices, 'zh-TW')?.name).toBe('tw')
  })

  it('falls back to any voice of the same language', () => {
    expect(pickVoice([voice('zh-CN'), voice('en-GB')], 'zh-TW')?.lang).toBe('zh-CN')
    expect(pickVoice([voice('en-AU')], 'en')?.lang).toBe('en-AU')
  })

  it('returns null when nothing matches', () => {
    expect(pickVoice([voice('ja-JP')], 'en')).toBeNull()
  })
})

describe('useSpeech', () => {
  beforeEach(() => {
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    localStorage.clear()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('is off by default and unsupported without speechSynthesis', () => {
    const { speech } = setup(undefined)
    expect(speech.supported).toBe(false)
    expect(speech.enabled.value).toBe(false)
  })

  it('does not speak while disabled', async () => {
    const { synth, raw } = fakeSynth()
    const { speech } = setup(synth)
    await speech.narrator.speak('hello', 'en')
    expect(raw.speak).not.toHaveBeenCalled()
  })

  it('speaks with the matching language, voice and rate, and resolves on end', async () => {
    const { synth, spoken } = fakeSynth([voice('en-US', 'us')])
    const { speech } = setup(synth)
    speech.enabled.value = true
    speech.rate.value = 1.25

    let done = false
    const promise = speech.narrator.speak('hello', 'en').then(() => (done = true))
    const utterance = spoken[0]
    expect(utterance?.lang).toBe('en-US')
    expect(utterance?.rate).toBe(1.25)
    expect((utterance?.voice as SpeechSynthesisVoice).name).toBe('us')

    await Promise.resolve()
    expect(done).toBe(false)
    utterance?.onend?.()
    await promise
    expect(done).toBe(true)
  })

  it('resolves the current narration when stopped or turned off', async () => {
    const { synth, raw } = fakeSynth()
    const { speech } = setup(synth)
    speech.enabled.value = true
    const first = speech.narrator.speak('one', 'en')
    speech.narrator.stop()
    await first

    const second = speech.narrator.speak('two', 'en')
    speech.enabled.value = false
    await nextTick()
    await second
    expect(raw.cancel).toHaveBeenCalled()
  })

  it('gives up waiting when the browser never reports the end', async () => {
    vi.useFakeTimers()
    const { synth } = fakeSynth()
    const { speech } = setup(synth)
    speech.enabled.value = true
    let done = false
    void speech.narrator.speak('hi', 'en').then(() => (done = true))
    await vi.advanceTimersByTimeAsync(10_000)
    expect(done).toBe(true)
  })

  it('remembers the settings', async () => {
    const first = setup(fakeSynth().synth)
    first.speech.enabled.value = true
    first.speech.rate.value = 0.75
    await nextTick()
    first.scope.stop()

    const second = setup(fakeSynth().synth)
    expect(second.speech.enabled.value).toBe(true)
    expect(second.speech.rate.value).toBe(0.75)
  })

  it('ignores corrupted settings', () => {
    localStorage.setItem('whiteboard-tutor.speech', '{"enabled": "yes", "rate": 9}')
    const { speech } = setup(fakeSynth().synth)
    expect(speech.enabled.value).toBe(false)
    expect(speech.rate.value).toBe(1)
  })
})
