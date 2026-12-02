<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { LessonStep } from '@/types/lesson'

const {
  steps,
  currentIndex,
  followUpStepIds = new Set<string>(),
  openStepId = null,
} = defineProps<{
  steps: LessonStep[]
  currentIndex: number
  /** 可以追問的步驟 id；空集合代表這堂課不能追問 */
  followUpStepIds?: ReadonlySet<string>
  /** 目前展開追問輸入框的步驟 */
  openStepId?: string | null
}>()

const emit = defineEmits<{
  select: [index: number]
  toggleFollowUp: [stepId: string]
}>()

defineSlots<{
  /** 展開的追問輸入框 */
  'follow-up'(props: { step: LessonStep; index: number }): unknown
}>()

const { t } = useI18n()
</script>

<template>
  <nav class="step-list" :aria-label="t('player.steps')">
    <h2 class="step-list-title">{{ t('player.steps') }}</h2>
    <ol class="steps">
      <li v-for="(step, index) in steps" :key="step.id">
        <div class="step-row">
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
          <button
            v-if="followUpStepIds.has(step.id)"
            type="button"
            class="follow-up-toggle"
            :class="{ 'is-open': openStepId === step.id }"
            :aria-expanded="openStepId === step.id"
            :aria-label="t('followUp.askStep', { step: index + 1 })"
            :title="t('followUp.askStep', { step: index + 1 })"
            @click="emit('toggleFollowUp', step.id)"
          >
            {{ t('followUp.label') }}
          </button>
        </div>
        <slot v-if="openStepId === step.id" name="follow-up" :step="step" :index="index" />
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

.step-row {
  display: flex;
  align-items: flex-start;
  gap: 4px;
}

.step {
  display: flex;
  flex: 1;
  min-width: 0;
  gap: 10px;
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

.step:hover,
.follow-up-toggle:hover {
  background: var(--hover-bg);
}

.step:focus-visible,
.follow-up-toggle:focus-visible {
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

.follow-up-toggle {
  flex: none;
  margin-top: 6px;
  padding: 2px 8px;
  border: 1px solid var(--board-edge);
  border-radius: 10px;
  background: transparent;
  color: var(--accent-strong);
  font: inherit;
  font-size: 12px;
  line-height: 1.5;
  cursor: pointer;
}

.follow-up-toggle.is-open {
  border-color: var(--accent);
  background: var(--accent-soft);
}
</style>
