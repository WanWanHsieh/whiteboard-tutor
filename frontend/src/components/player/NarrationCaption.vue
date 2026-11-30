<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { narration } = defineProps<{
  /** 目前這一步的旁白；尚未開始時為 null */
  narration: string | null
}>()

const { t } = useI18n()
</script>

<template>
  <p class="caption" :class="{ 'is-idle': narration === null }" aria-live="polite">
    {{ narration ?? t('player.ready') }}
  </p>
</template>

<style scoped>
.caption {
  margin: 0;
  min-height: 3.2em;
  padding: 12px 16px;
  border-radius: 8px;
  background: var(--caption-bg);
  font-size: 17px;
  line-height: 1.6;
}

.is-idle {
  color: var(--text-secondary);
}
</style>
