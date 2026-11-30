import { onScopeDispose, readonly, shallowRef } from 'vue'
import { fetchMeta, type ApiMeta } from '@/api/lessons'

/** 讀取後端目前模式與示範問題；後端沒開時 available 為 false，範例課程仍可使用 */
export function useApiMeta() {
  const meta = shallowRef<ApiMeta | null>(null)
  const available = shallowRef<boolean | null>(null)
  const controller = new AbortController()

  fetchMeta(controller.signal)
    .then((value) => {
      meta.value = value
      available.value = true
    })
    .catch(() => {
      if (!controller.signal.aborted) available.value = false
    })

  onScopeDispose(() => controller.abort())

  return { meta: readonly(meta), available: readonly(available) }
}
