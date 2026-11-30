<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <div class="board-preparing" role="status" aria-live="polite">
    <svg class="pen" viewBox="0 0 64 24" aria-hidden="true">
      <path class="scribble" d="M4 16 C 12 4, 20 22, 28 12 S 44 4, 52 14 S 58 18, 60 10" />
    </svg>
    <p class="preparing-title">{{ t('ask.preparing') }}</p>
    <p class="preparing-sub">{{ t('ask.preparingHint') }}</p>
  </div>
</template>

<style scoped>
.board-preparing {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 320px;
  border-radius: 12px;
  background: var(--board-bg);
  box-shadow: inset 0 0 0 1px var(--board-edge);
  color: var(--ink-blue);
}

.pen {
  width: 96px;
  height: 36px;
}

.scribble {
  fill: none;
  stroke: currentColor;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-dasharray: 90;
  animation: scribble 1.6s ease-in-out infinite;
}

.preparing-title {
  margin: 0;
  font-family: var(--board-font);
  font-size: 22px;
  color: var(--ink-ink);
}

.preparing-sub {
  margin: 0;
  color: var(--text-secondary);
  font-size: 13px;
}

@keyframes scribble {
  0% {
    stroke-dashoffset: 90;
  }
  60%,
  100% {
    stroke-dashoffset: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .scribble {
    animation: none;
    stroke-dasharray: none;
  }
}
</style>
