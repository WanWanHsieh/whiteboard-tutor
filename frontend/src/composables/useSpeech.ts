import { onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import type { LessonLocale } from '@/types/lesson'

/** 播放器只需要這幾個能力；測試時可換成假的 */
export interface Narrator {
  readonly enabled: Readonly<Ref<boolean>>
  /** 念出一段旁白；念完、被打斷或出錯都會 resolve */
  speak(text: string, locale: LessonLocale): Promise<void>
  stop(): void
}

export const SPEECH_RATES = [0.75, 1, 1.25] as const
export type SpeechRate = (typeof SPEECH_RATES)[number]

const STORAGE_KEY = 'whiteboard-tutor.speech'
const SPEECH_LANG: Record<LessonLocale, string> = { 'zh-TW': 'zh-TW', en: 'en-US' }
/** 依語言排序的聲音偏好：先找完全相符，再找同語系 */
const VOICE_PREFERENCES: Record<LessonLocale, string[]> = {
  'zh-TW': ['zh-tw', 'zh-hant', 'cmn-hant-tw', 'zh'],
  en: ['en-us', 'en-gb', 'en'],
}
/** 保險用的最長朗讀時間（每字元毫秒數，以語速 1 計），避免瀏覽器漏發 end 事件時卡住 */
const MAX_MS_PER_CHAR: Record<LessonLocale, number> = { 'zh-TW': 450, en: 140 }

interface StoredSettings {
  enabled: boolean
  rate: SpeechRate
}

function readSettings(): StoredSettings {
  const fallback: StoredSettings = { enabled: false, rate: 1 }
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (typeof raw !== 'object' || raw === null) return fallback
    const { enabled, rate } = raw as Record<string, unknown>
    return {
      enabled: enabled === true,
      rate: SPEECH_RATES.find((r) => r === rate) ?? fallback.rate,
    }
  } catch {
    return fallback
  }
}

function saveSettings(settings: StoredSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // 無痕模式或儲存空間被封鎖：設定只在這次有效
  }
}

export function pickVoice(
  voices: readonly SpeechSynthesisVoice[],
  locale: LessonLocale,
): SpeechSynthesisVoice | null {
  const normalized = voices.map((voice) => ({
    voice,
    lang: voice.lang.replace('_', '-').toLowerCase(),
  }))
  for (const preference of VOICE_PREFERENCES[locale]) {
    const match = normalized.find(
      ({ lang }) => lang === preference || lang.startsWith(`${preference}-`),
    )
    if (match) return match.voice
  }
  return null
}

/**
 * 用瀏覽器內建的 Web Speech API 朗讀旁白。不支援的瀏覽器 supported 為 false，播放器照常只顯示字幕。
 * 預設關閉；開關與語速記在 localStorage。
 */
export function useSpeech(
  synth: SpeechSynthesis | undefined = typeof window === 'undefined'
    ? undefined
    : window.speechSynthesis,
) {
  const supported = synth !== undefined && typeof SpeechSynthesisUtterance !== 'undefined'
  const stored = readSettings()
  const enabled = shallowRef(supported && stored.enabled)
  const rate = shallowRef<SpeechRate>(stored.rate)
  let voices: SpeechSynthesisVoice[] = []
  let finishCurrent: (() => void) | null = null

  function loadVoices() {
    voices = synth?.getVoices() ?? []
  }

  if (synth) {
    loadVoices()
    // Chrome 的聲音清單是非同步載入的
    synth.addEventListener?.('voiceschanged', loadVoices)
    onScopeDispose(() => synth.removeEventListener?.('voiceschanged', loadVoices))
  }

  function stop() {
    const finish = finishCurrent
    finishCurrent = null
    synth?.cancel()
    finish?.()
  }

  function speak(text: string, locale: LessonLocale): Promise<void> {
    stop()
    if (!synth || !supported || !enabled.value || text.trim() === '') return Promise.resolve()

    return new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(guard)
        if (finishCurrent === finish) finishCurrent = null
        resolve()
      }
      // 保險：部分瀏覽器偶爾漏發 end 事件，超過合理時間就當作念完
      const guard = setTimeout(finish, (text.length * MAX_MS_PER_CHAR[locale]) / rate.value + 3000)

      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = SPEECH_LANG[locale]
      const voice = pickVoice(voices, locale)
      if (voice) utterance.voice = voice
      utterance.rate = rate.value
      utterance.onend = finish
      utterance.onerror = finish

      finishCurrent = finish
      synth.speak(utterance)
    })
  }

  watch([enabled, rate], ([on, r]) => saveSettings({ enabled: on, rate: r }))
  watch(enabled, (on) => {
    if (!on) stop()
  })
  onScopeDispose(stop)

  const narrator: Narrator = { enabled, speak, stop }
  return { supported, enabled, rate, narrator }
}
