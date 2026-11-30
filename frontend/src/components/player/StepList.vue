<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { LessonStep } from '@/types/lesson'

const { steps, currentIndex } = defineProps<{
  steps: LessonStep[]
  currentIndex: number
}>()

const emit = defineEmits<{
  select: [index: number]
}>()

const { t } = useI18n()
</script>

<template>
  <nav class="step-list" :aria-label="t('player.steps')">
    <h2 class="step-list-title">{{ t('player.steps') }}</h2>
    <ol class="steps">
      <li v-for="(step, index) in steps" :key="step.id">
        <button
          type="button"
          class="step"
          :class="{ 'is-current': index === currentIndex, 'is-done': index < currentIndex }"
          :aria-current="index === currentIndex ? 'step' : undefined"
          @click="emit('select', index)"
        >
          <span class="step-number">{{ index + 1 }}</span>
          <span class="step-text">{{ step.narration }}</span>
        </button>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.step-list-title {
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-secondary);
}

.steps {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.step {
  display: flex;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-secondary);
  font: inherit;
  font-size: 14px;
  line-height: 1.5;
  text-align: left;
  cursor: pointer;
}

.step:hover {
  background: var(--hover-bg);
}

.step:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

.step.is-done {
  color: var(--text-primary);
}

.step.is-current {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.step-number {
  flex: none;
  width: 1.5em;
  font-variant-numeric: tabular-nums;
  font-weight: 500;
}

.step-text {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
