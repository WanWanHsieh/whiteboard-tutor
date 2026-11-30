import { createI18n } from 'vue-i18n'
import type { LessonLocale } from '@/types/lesson'
import en from './en'
import zhTW from './zh-TW'

export type AppLocale = LessonLocale
export const APP_LOCALES: readonly AppLocale[] = ['zh-TW', 'en']

const STORAGE_KEY = 'whiteboard-tutor.locale'

function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === 'string' && (APP_LOCALES as readonly string[]).includes(value)
}

/** 依序取：使用者上次選擇 → 瀏覽器語言 → 繁中 */
export function detectLocale(): AppLocale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (isAppLocale(saved)) return saved
  } catch {
    // 無痕模式或停用儲存時略過
  }
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh-TW' : 'en'
}

export function saveLocale(locale: AppLocale) {
  try {
    localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    // 無法儲存時不影響使用
  }
}

export const i18n = createI18n({
  legacy: false,
  locale: detectLocale(),
  fallbackLocale: 'en',
  messages: { 'zh-TW': zhTW, en },
})
