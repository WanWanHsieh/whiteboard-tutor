<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { NButton, NInput } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import type { GeneratorErrorCode } from '@/composables/useLessonGenerator'
import type { LessonLocale } from '@/types/lesson'

const MAX_LENGTH = 300

const { suggestions, pending, errorCode, demo, lang } = defineProps<{
  /** 這一步的建議追問（示範模式能回答的問題） */
  suggestions: string[]
  pending: boolean
  errorCode: GeneratorErrorCode | null
  demo: boolean
  lang: LessonLocale
}>()

const emit = defineEmits<{
  submit: [question: string]
  close: []
}>()

const { t } = useI18n()

const question = shallowRef('')
const showEmptyError = shallowRef(false)

const errorText = computed(() => {
  if (showEmptyError.value) return t('ask.empty')
  if (!errorCode) return null
  // 示範模式找不到這題時，引導使用者改點建議問題
  if (errorCode === 'DEMO_QUESTION_NOT_FOUND') return t('followUp.demoOnly')
  return t(`errors.${errorCode}`)
})

function onInput(value: string) {
  question.value = value
  showEmptyError.value = false
}

function onSubmit() {
  const text = question.value.trim()
  if (!text) {
    showEmptyError.value = true
    return
  }
  emit('submit', text)
}

function askSuggestion(text: string) {
  question.value = text
  showEmptyError.value = false
  emit('submit', text)
}
</script>

<template>
  <form class="follow-up" novalidate @submit.prevent="onSubmit">
    <NInput
      :value="question"
      size="small"
      autofocus
      :placeholder="t('followUp.placeholder')"
      :maxlength="MAX_LENGTH"
      :disabled="pending"
      :input-props="{ 'aria-label': t('followUp.placeholder'), lang }"
      :status="showEmptyError ? 'error' : undefined"
      @update:value="onInput"
      @keydown.enter.prevent="onSubmit"
    />
    <div class="actions">
      <NButton size="small" type="primary" attr-type="submit" :loading="pending">
        {{ pending ? t('ask.generating') : t('followUp.submit') }}
      </NButton>
      <NButton size="small" quaternary @click="emit('close')">{{ t('followUp.cancel') }}</NButton>
    </div>
    <p v-if="errorText" class="error" role="alert">{{ errorText }}</p>
    <div v-if="suggestions.length > 0" class="suggestions">
      <span class="suggestions-label">{{ t('followUp.suggestions') }}</span>
      <button
        v-for="item in suggestions"
        :key="item"
        type="button"
        class="suggestion"
        :lang="lang"
        :disabled="pending"
        @click="askSuggestion(item)"
      >
        {{ item }}
      </button>
    </div>
    <p v-if="demo" class="hint">{{ t('followUp.demoHint') }}</p>
  </form>
</template>

<style scoped>
.follow-up {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 4px 0 8px 34px;
  padding: 10px;
  border-radius: 8px;
  background: var(--caption-bg);
  box-shadow: inset 0 0 0 1px var(--board-edge);
}

.actions {
  display: flex;
  gap: 6px;
}

.error {
  margin: 0;
  color: var(--ink-red);
  font-size: 13px;
}

.suggestions {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.suggestions-label,
.hint {
  margin: 0;
  color: var(--text-secondary);
  font-size: 12px;
}

.suggestion {
  padding: 4px 10px;
  border: none;
  border-radius: 12px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font: inherit;
  font-size: 13px;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
}

.suggestion:hover:not(:disabled) {
  background: var(--hover-bg);
}

.suggestion:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

.suggestion:disabled {
  cursor: default;
  opacity: 0.6;
}
</style>
