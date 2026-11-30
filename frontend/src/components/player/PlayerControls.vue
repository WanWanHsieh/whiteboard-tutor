<script setup lang="ts">
import { computed } from 'vue'
import { NButton, NSpace } from 'naive-ui'
import { useI18n } from 'vue-i18n'

const { isPlaying, isAtEnd, stepIndex, stepCount } = defineProps<{
  isPlaying: boolean
  isAtEnd: boolean
  stepIndex: number
  stepCount: number
}>()

const emit = defineEmits<{
  play: []
  pause: []
  prev: []
  next: []
}>()

const { t } = useI18n()

const mainLabel = computed(() => {
  if (isPlaying) return t('player.pause')
  return isAtEnd ? t('player.replay') : t('player.play')
})

const progress = computed(() =>
  t('player.progress', { current: Math.max(stepIndex + 1, 0), total: stepCount }),
)

function onMainClick() {
  if (isPlaying) emit('pause')
  else emit('play')
}
</script>

<template>
  <div class="player-controls">
    <NSpace :size="8" align="center">
      <NButton :disabled="stepIndex < 0" @click="emit('prev')">{{ t('player.prev') }}</NButton>
      <NButton type="primary" class="main-button" @click="onMainClick">{{ mainLabel }}</NButton>
      <NButton :disabled="isAtEnd" @click="emit('next')">{{ t('player.next') }}</NButton>
    </NSpace>
    <span class="progress" aria-live="polite">{{ progress }}</span>
  </div>
</template>

<style scoped>
.player-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.main-button {
  min-width: 88px;
}

.progress {
  color: var(--text-secondary);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
</style>
