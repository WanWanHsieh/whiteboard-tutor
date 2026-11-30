<script setup lang="ts">
import { computed, nextTick, shallowRef } from 'vue'
import { NAlert, NSelect, NTag } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import AskQuestionForm from '@/components/AskQuestionForm.vue'
import NarrationCaption from '@/components/player/NarrationCaption.vue'
import PlayerControls from '@/components/player/PlayerControls.vue'
import StepList from '@/components/player/StepList.vue'
import BoardPreparing from '@/components/whiteboard/BoardPreparing.vue'
import WhiteboardStage from '@/components/whiteboard/WhiteboardStage.vue'
import { useApiMeta } from '@/composables/useApiMeta'
import { useLessonGenerator } from '@/composables/useLessonGenerator'
import { useLessonPlayer } from '@/composables/useLessonPlayer'
import { sampleLessons } from '@/data/lessons'
import type { Lesson, LessonLocale } from '@/types/lesson'
import { boardHeightFor } from '@/whiteboard/layout'

const { t, locale } = useI18n()

const firstLesson = sampleLessons[0]
if (!firstLesson) throw new Error('No sample lessons defined')

// 目前在白板上的課程：範例或剛產生的課程。預設挑選與介面語言相同的範例
const lesson = shallowRef<Lesson>(
  sampleLessons.find((l) => l.locale === locale.value) ?? firstLesson,
)

const selectedSampleId = computed<string | null>({
  get: () => (sampleLessons.some((l) => l.id === lesson.value.id) ? lesson.value.id : null),
  set: (id) => {
    const sample = sampleLessons.find((l) => l.id === id)
    if (sample) lesson.value = sample
  },
})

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

const { meta, available } = useApiMeta()
const demoQuestions = computed(() => meta.value?.demoQuestions ?? [])
const generator = useLessonGenerator()
const { pending, errorCode } = generator

async function onAsk({
  question,
  locale: narrationLocale,
}: {
  question: string
  locale: LessonLocale
}) {
  const generated = await generator.request(question, narrationLocale)
  if (!generated) return
  lesson.value = generated
  // 等播放器因換課重置後再開始自動播放
  await nextTick()
  player.play()
}
</script>

<template>
  <section class="lesson-view">
    <AskQuestionForm
      :pending="pending"
      :mode="meta?.mode ?? null"
      :available="available"
      :demo-questions="demoQuestions"
      @submit="onAsk"
    />
    <NAlert
      v-if="errorCode"
      type="error"
      closable
      :title="t('errors.title')"
      @close="generator.clearError"
    >
      {{ t(`errors.${errorCode}`) }}
    </NAlert>

    <div class="lesson-header">
      <NSelect
        v-model:value="selectedSampleId"
        class="lesson-select"
        :options="lessonOptions"
        :placeholder="t('lesson.pick')"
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
        <BoardPreparing v-if="pending" />
        <WhiteboardStage
          v-else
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
