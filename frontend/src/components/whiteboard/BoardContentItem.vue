<script setup lang="ts">
import { computed } from 'vue'
import katex from 'katex'
import type { ContentElement } from '@/types/lesson'
import { ELEMENT_DRAW_MS } from '@/whiteboard/playback'
import { positionOf } from '@/whiteboard/layout'

const { element, animate, delayMs } = defineProps<{
  element: ContentElement
  animate: boolean
  delayMs: number
}>()

// latex 之後來自 AI，視為不可信輸入。v-html 的安全性依賴：
// - trust: false（停用 \href、\htmlData 等指令；絕不可改成 true）
// - KaTeX ≥ 0.16.10（含 CVE-2024-28243～28246 修補）
// - maxSize / maxExpand 限制尺寸與巨集展開，避免卡住頁面
const KATEX_OPTIONS = {
  throwOnError: false,
  output: 'html',
  trust: false,
  strict: 'ignore',
  maxSize: 10,
  maxExpand: 100,
} as const

const mathHtml = computed(() =>
  element.kind === 'math' ? katex.renderToString(element.latex, KATEX_OPTIONS) : '',
)

const itemStyle = computed(() => {
  const { x, y } = positionOf(element)
  return {
    left: `${x}px`,
    top: `${y}px`,
    animationDelay: `${delayMs}ms`,
    animationDuration: `${ELEMENT_DRAW_MS}ms`,
  }
})

const itemClasses = computed(() => [
  `ink-${element.color ?? 'ink'}`,
  `size-${element.size ?? 'md'}`,
  { 'is-writing': animate },
])
</script>

<template>
  <div class="board-item" :class="itemClasses" :style="itemStyle" :data-el-id="element.id">
    <!-- eslint-disable-next-line vue/no-v-html -- KaTeX 產生的 HTML，見上方說明 -->
    <span v-if="element.kind === 'math'" class="board-math" v-html="mathHtml" />
    <span v-else>{{ element.content }}</span>
  </div>
</template>

<style scoped>
.board-item {
  position: absolute;
  white-space: nowrap;
  line-height: 1.2;
  font-family: var(--board-font);
}

.size-sm {
  font-size: 22px;
}
.size-md {
  font-size: 28px;
}
.size-lg {
  font-size: 36px;
}

.is-writing {
  animation-name: write;
  animation-timing-function: ease-out;
  animation-fill-mode: both;
}

@keyframes write {
  from {
    clip-path: inset(0 100% 0 0);
  }
  to {
    clip-path: inset(0 0 0 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .is-writing {
    animation: none;
  }
}
</style>
