<script setup lang="ts">
import { NButton } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import type { LessonLocale } from '@/types/lesson'

const { question, lang } = defineProps<{
  question: string
  lang: LessonLocale
}>()

const emit = defineEmits<{
  back: []
}>()

const { t } = useI18n()
</script>

<template>
  <div class="follow-up-bar">
    <NButton size="small" @click="emit('back')">← {{ t('followUp.back') }}</NButton>
    <span class="label">{{ t('followUp.label') }}</span>
    <span class="question" :lang="lang">{{ question }}</span>
  </div>
</template>

<style scoped>
.follow-up-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--accent-soft);
}

.label {
  color: var(--accent-strong);
  font-size: 13px;
  font-weight: 500;
}

.question {
  color: var(--text-primary);
  font-size: 15px;
}
</style>
