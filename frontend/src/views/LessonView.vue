<script setup lang="ts">
import { computed, nextTick, shallowRef, watch } from 'vue'
import { NAlert, NSelect, NTag } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import AskQuestionForm from '@/components/AskQuestionForm.vue'
import FollowUpBar from '@/components/player/FollowUpBar.vue'
import FollowUpPanel from '@/components/player/FollowUpPanel.vue'
import NarrationCaption from '@/components/player/NarrationCaption.vue'
import PlayerControls from '@/components/player/PlayerControls.vue'
import SpeechSettings from '@/components/player/SpeechSettings.vue'
import StepList from '@/components/player/StepList.vue'
import BoardPreparing from '@/components/whiteboard/BoardPreparing.vue'
import WhiteboardStage from '@/components/whiteboard/WhiteboardStage.vue'
import { useApiMeta } from '@/composables/useApiMeta'
import { useFollowUp } from '@/composables/useFollowUp'
import { useLessonGenerator } from '@/composables/useLessonGenerator'
import { useLessonPlayer } from '@/composables/useLessonPlayer'
import { useSpeech } from '@/composables/useSpeech'
import { sampleLessons } from '@/data/lessons'
import type { Lesson, LessonLocale } from '@/types/lesson'
import { boardHeightFor } from '@/whiteboard/layout'
import { normalizeQuestion } from '@/whiteboard/normalize'

const { t, locale } = useI18n()

const firstLesson = sampleLessons[0]
if (!firstLesson) throw new Error('No sample lessons defined')

// 原課程：範例或剛產生的課程。預設挑選與介面語言相同的範例
const rootLesson = shallowRef<Lesson>(
  sampleLessons.find((l) => l.locale === locale.value) ?? firstLesson,
)

const followUp = useFollowUp()
const { active: activeFollowUp, pending: followUpPending, errorCode: followUpError } = followUp

// 白板上正在播放的課程：追問時是追問的短白板，否則是原課程
const lesson = computed(() => activeFollowUp.value?.lesson ?? rootLesson.value)

const selectedSampleId = computed<string | null>({
  get: () => (sampleLessons.some((l) => l.id === rootLesson.value.id) ? rootLesson.value.id : null),
  set: (id) => {
    const sample = sampleLessons.find((l) => l.id === id)
    if (!sample) return
    followUp.close()
    rootLesson.value = sample
  },
})

const lessonOptions = computed(() =>
  sampleLessons.map((l) => ({
    label: t('lesson.option', { title: l.title, subject: t(`lesson.subject.${l.subject}`) }),
    value: l.id,
  })),
)

const boardHeight = computed(() => boardHeightFor(lesson.value))

const speech = useSpeech()
const { enabled: speechEnabled, rate: speechRate } = speech

const player = useLessonPlayer(lesson, { narrator: speech.narrator })
const { stepIndex, isPlaying, isAtEnd, stepCount, currentStep, elements } = player
const narration = computed(() => currentStep.value?.narration ?? null)

const { meta, available } = useApiMeta()
const demoQuestions = computed(() => meta.value?.demoQuestions ?? [])
const generator = useLessonGenerator()
const { pending, errorCode } = generator
const boardPending = computed(() => pending.value || followUpPending.value)

async function onAsk({
  question,
  locale: narrationLocale,
}: {
  question: string
  locale: LessonLocale
}) {
  followUp.close()
  const generated = await generator.request(question, narrationLocale)
  if (!generated) return
  rootLesson.value = generated
  // 等播放器因換課重置後再開始自動播放
  await nextTick()
  player.play()
}

// ---------- 追問 ----------

/** 示範模式能回答的追問，依步驟分組（只取目前這堂原課程的） */
const suggestionsByStep = computed(() => {
  const key = normalizeQuestion(rootLesson.value.question)
  const result = new Map<string, string[]>()
  for (const item of meta.value?.demoFollowUps ?? []) {
    if (normalizeQuestion(item.lessonQuestion) !== key) continue
    result.set(item.stepId, [...(result.get(item.stepId) ?? []), item.question])
  }
  return result
})

/** 哪些步驟顯示「追問」：後端沒開或正在看追問白板時都不行；示範模式只開放有建議問題的步驟 */
const followUpStepIds = computed<ReadonlySet<string>>(() => {
  if (available.value !== true || activeFollowUp.value) return new Set()
  if (meta.value?.mode === 'demo') return new Set(suggestionsByStep.value.keys())
  return new Set(rootLesson.value.steps.map((step) => step.id))
})

// 換了原課程（範例或新產生的課程），進行中或已顯示的追問都屬於舊課程
watch(rootLesson, () => followUp.close())

const openStepId = shallowRef<string | null>(null)
watch(lesson, () => {
  openStepId.value = null
})

function toggleFollowUp(stepId: string) {
  followUp.close()
  followUp.clearError()
  openStepId.value = openStepId.value === stepId ? null : stepId
}

function closeFollowUpPanel() {
  followUp.close()
  followUp.clearError()
  openStepId.value = null
}

async function onFollowUp(index: number, question: string) {
  const ok = await followUp.submit(rootLesson.value, index, question)
  if (!ok) return
  await nextTick()
  player.play()
}

async function backToLesson() {
  const origin = activeFollowUp.value?.stepIndex ?? -1
  followUp.close()
  // 回到原課程中追問的那一步
  await nextTick()
  player.select(origin)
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
        <span class="question-text" :lang="rootLesson.locale">{{ rootLesson.question }}</span>
        <NTag size="small" :bordered="false">{{ t(`lesson.locale.${rootLesson.locale}`) }}</NTag>
      </div>
    </div>

    <div class="lesson-body">
      <div class="lesson-main">
        <FollowUpBar
          v-if="activeFollowUp"
          :question="activeFollowUp.lesson.question"
          :lang="activeFollowUp.lesson.locale"
          @back="backToLesson"
        />
        <BoardPreparing v-if="boardPending" />
        <WhiteboardStage
          v-else
          :key="lesson.id"
          :elements="elements"
          :height="boardHeight"
          :lang="lesson.locale"
        />
        <NarrationCaption :narration="narration" :lang="lesson.locale" />
        <div class="player-row">
          <PlayerControls
            class="player-controls"
            :is-playing="isPlaying"
            :is-at-end="isAtEnd"
            :step-index="stepIndex"
            :step-count="stepCount"
            @play="player.play"
            @pause="player.pause"
            @prev="player.prev"
            @next="player.next"
          />
          <SpeechSettings
            v-if="speech.supported"
            v-model:enabled="speechEnabled"
            v-model:rate="speechRate"
          />
        </div>
      </div>
      <aside class="lesson-aside">
        <StepList
          :steps="lesson.steps"
          :current-index="stepIndex"
          :lang="lesson.locale"
          :follow-up-step-ids="followUpStepIds"
          :open-step-id="openStepId"
          @select="player.select"
          @toggle-follow-up="toggleFollowUp"
        >
          <template #follow-up="{ step, index }">
            <FollowUpPanel
              :suggestions="suggestionsByStep.get(step.id) ?? []"
              :pending="followUpPending"
              :error-code="followUpError"
              :demo="meta?.mode === 'demo'"
              :lang="lesson.locale"
              @submit="(question) => onFollowUp(index, question)"
              @close="closeFollowUpPanel"
            />
          </template>
        </StepList>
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

.player-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 20px;
}

.player-controls {
  flex: 1 1 320px;
}

@media (max-width: 860px) {
  .lesson-body {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
