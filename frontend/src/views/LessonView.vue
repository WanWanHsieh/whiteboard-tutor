<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { NSelect, NTag } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import NarrationCaption from '@/components/player/NarrationCaption.vue'
import PlayerControls from '@/components/player/PlayerControls.vue'
import StepList from '@/components/player/StepList.vue'
import WhiteboardStage from '@/components/whiteboard/WhiteboardStage.vue'
import { useLessonPlayer } from '@/composables/useLessonPlayer'
import { sampleLessons } from '@/data/lessons'
import type { Lesson } from '@/types/lesson'
import { boardHeightFor } from '@/whiteboard/layout'

const { t, locale } = useI18n()

const firstLesson = sampleLessons[0]
if (!firstLesson) throw new Error('No sample lessons defined')

// 預設挑選與介面語言相同的範例
const selectedId = shallowRef(
  (sampleLessons.find((l) => l.locale === locale.value) ?? firstLesson).id,
)
const lesson = computed<Lesson>(
  () => sampleLessons.find((l) => l.id === selectedId.value) ?? firstLesson,
)

const lessonOptions = computed(() =>
  sampleLessons.map((l) => ({
    label: t('lesson.option', { title: l.title, subject: t(`lesson.subject.${l.subject}`) }),
    value: l.id,
  })),
)

const boardHeight = computed(() => boardHeightFor(lesson.value))

const player = useLessonPlayer(lesson)
const { stepIndex, isPlaying, isAtEnd, stepCount, currentStep, elements } = player
const narration = computed(() => currentStep.value?.narration ?? null)
</script>

<template>
  <section class="lesson-view">
    <div class="lesson-header">
      <NSelect
        v-model:value="selectedId"
        class="lesson-select"
        :options="lessonOptions"
        :aria-label="t('lesson.pick')"
      />
      <div class="question">
        <span class="question-label">{{ t('lesson.question') }}</span>
        <span class="question-text" :lang="lesson.locale">{{ lesson.question }}</span>
        <NTag size="small" :bordered="false">{{ t(`lesson.locale.${lesson.locale}`) }}</NTag>
      </div>
    </div>

    <div class="lesson-body">
      <div class="lesson-main">
        <WhiteboardStage
          :key="lesson.id"
          :elements="elements"
          :height="boardHeight"
          :lang="lesson.locale"
        />
        <NarrationCaption :narration="narration" :lang="lesson.locale" />
        <PlayerControls
          :is-playing="isPlaying"
          :is-at-end="isAtEnd"
          :step-index="stepIndex"
          :step-count="stepCount"
          @play="player.play"
          @pause="player.pause"
          @prev="player.prev"
          @next="player.next"
        />
      </div>
      <aside class="lesson-aside">
        <StepList
          :steps="lesson.steps"
          :current-index="stepIndex"
          :lang="lesson.locale"
          @select="player.select"
        />
      </aside>
    </div>
  </section>
</template>

<style scoped>
.lesson-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.lesson-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 20px;
}

.lesson-select {
  width: 280px;
  max-width: 100%;
}

.question {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.question-label {
  color: var(--text-secondary);
  font-size: 14px;
}

.question-text {
  font-size: 18px;
  font-weight: 500;
}

.lesson-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 260px;
  gap: 20px;
  align-items: start;
}

.lesson-main {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (max-width: 860px) {
  .lesson-body {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
