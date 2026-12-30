<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { NButton, NInput, NRadioButton, NRadioGroup, NSelect, NTag } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import type { DemoQuestion, GeneratorMode } from '@/api/lessons'
import type { LessonLocale, LessonSubject } from '@/types/lesson'

const { pending, mode, available, demoQuestions } = defineProps<{
  pending: boolean
  mode: GeneratorMode | null
  /** 後端是否連得上；null 表示還在確認 */
  available: boolean | null
  demoQuestions: readonly DemoQuestion[]
}>()

const emit = defineEmits<{
  submit: [payload: { question: string; locale: LessonLocale }]
}>()

const MAX_LENGTH = 300
const SUBJECTS: readonly LessonSubject[] = ['math', 'english']

const { t, locale: uiLocale } = useI18n()

const question = shallowRef('')
const narrationLocale = shallowRef<LessonLocale>(uiLocale.value === 'en' ? 'en' : 'zh-TW')
const showEmptyError = shallowRef(false)

const demoSubject = shallowRef<LessonSubject>('math')

/** 目前科目的示範問題；與介面語言相同的排前面 */
const visibleDemoQuestions = computed(() => {
  const items = demoQuestions.filter((item) => item.subject === demoSubject.value)
  return [
    ...items.filter((item) => item.locale === uiLocale.value),
    ...items.filter((item) => item.locale !== uiLocale.value),
  ]
})

const localeOptions = computed(() => [
  { label: t('ask.narration.zh-TW'), value: 'zh-TW' },
  { label: t('ask.narration.en'), value: 'en' },
])

const hint = computed(() => {
  if (available === false) return t('ask.offline')
  return mode === 'claude' ? t('ask.hintClaude') : t('ask.hintDemo')
})

function onSubmit() {
  const text = question.value.trim()
  if (!text) {
    showEmptyError.value = true
    return
  }
  emit('submit', { question: text, locale: narrationLocale.value })
}

function onInput(value: string) {
  question.value = value
  if (value.trim()) showEmptyError.value = false
}

function askDemo(item: DemoQuestion) {
  question.value = item.question
  narrationLocale.value = item.locale
  showEmptyError.value = false
  emit('submit', { question: item.question, locale: item.locale })
}
</script>

<template>
  <form class="ask-form" novalidate @submit.prevent="onSubmit">
    <div class="ask-row">
      <NInput
        :value="question"
        class="ask-input"
        :placeholder="t('ask.placeholder')"
        :maxlength="MAX_LENGTH"
        :disabled="pending"
        :input-props="{ 'aria-label': t('ask.label') }"
        :status="showEmptyError ? 'error' : undefined"
        @update:value="onInput"
        @keydown.enter.prevent="onSubmit"
      />
      <NSelect
        v-model:value="narrationLocale"
        class="ask-locale"
        :options="localeOptions"
        :disabled="pending"
        :aria-label="t('ask.narrationLabel')"
      />
      <NButton type="primary" attr-type="submit" :loading="pending">
        {{ pending ? t('ask.generating') : t('ask.submit') }}
      </NButton>
    </div>
    <p v-if="showEmptyError" class="ask-error" role="alert">{{ t('ask.empty') }}</p>
    <p class="ask-hint">
      <NTag v-if="mode === 'demo'" size="small" type="warning" :bordered="false">
        {{ t('ask.demoBadge') }}
      </NTag>
      {{ hint }}
    </p>
    <div v-if="mode === 'demo' && demoQuestions.length > 0" class="demo-questions">
      <span class="demo-label">{{ t('ask.tryThese') }}</span>
      <NRadioGroup
        v-model:value="demoSubject"
        size="small"
        role="radiogroup"
        :aria-label="t('ask.demoSubject')"
        @keydown.enter.prevent
      >
        <NRadioButton v-for="subject in SUBJECTS" :key="subject" :value="subject">
          {{ t(`lesson.subject.${subject}`) }}
        </NRadioButton>
      </NRadioGroup>
      <NButton
        v-for="item in visibleDemoQuestions"
        :key="item.question"
        class="demo-question"
        size="small"
        secondary
        round
        :disabled="pending"
        :lang="item.locale"
        @click="askDemo(item)"
      >
        {{ item.question }}
      </NButton>
    </div>
  </form>
</template>

<style scoped>
.ask-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  border-radius: 12px;
  background: var(--caption-bg);
  box-shadow: inset 0 0 0 1px var(--board-edge);
}

.ask-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ask-input {
  flex: 1 1 280px;
}

.ask-locale {
  width: 130px;
}

.ask-error {
  margin: 0;
  color: var(--ink-red);
  font-size: 13px;
}

.ask-hint {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: var(--text-secondary);
  font-size: 13px;
}

.demo-questions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

/* 窄螢幕上長問題要換行，不能超出卡片 */
.demo-question {
  max-width: 100%;
  height: auto;
  min-height: 28px;
  padding-block: 3px;
  line-height: 1.4;
  text-align: left;
  white-space: normal;
}

.demo-label {
  color: var(--text-secondary);
  font-size: 13px;
}
</style>
