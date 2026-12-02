<script setup lang="ts">
import { computed } from 'vue'
import { NSelect, NSwitch } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { SPEECH_RATES, type SpeechRate } from '@/composables/useSpeech'

const enabled = defineModel<boolean>('enabled', { required: true })
const rate = defineModel<SpeechRate>('rate', { required: true })

const { t } = useI18n()

const rateOptions = computed(() =>
  SPEECH_RATES.map((value) => ({ label: t('speech.rateOption', { rate: value }), value })),
)
</script>

<template>
  <div class="speech-settings">
    <NSwitch v-model:value="enabled" size="small" :aria-label="t('speech.label')" />
    <span class="label" @click="enabled = !enabled">{{ t('speech.label') }}</span>
    <NSelect
      v-model:value="rate"
      class="rate"
      size="small"
      :options="rateOptions"
      :aria-label="t('speech.rate')"
    />
  </div>
</template>

<style scoped>
.speech-settings {
  display: flex;
  align-items: center;
  gap: 8px;
}

.label {
  color: var(--text-secondary);
  font-size: 14px;
  cursor: pointer;
  user-select: none;
}

.rate {
  width: 96px;
}
</style>
