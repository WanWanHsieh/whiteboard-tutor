<script setup lang="ts">
import { computed } from 'vue'
import type { AnnotationElement } from '@/types/lesson'
import { buildAnnotationShape, type AnnotationShape } from '@/whiteboard/annotations'
import type { Box } from '@/whiteboard/layout'
import { ELEMENT_DRAW_MS, type DrawItem } from '@/whiteboard/playback'

const { items, boxes, width, height } = defineProps<{
  items: DrawItem<AnnotationElement>[]
  boxes: ReadonlyMap<string, Box>
  width: number
  height: number
}>()

interface RenderedAnnotation {
  shape: AnnotationShape
  animate: boolean
  style: Record<string, string>
}

const rendered = computed<RenderedAnnotation[]>(() =>
  items.flatMap((item) => {
    const shape = buildAnnotationShape(item.element, boxes)
    if (!shape) return []
    return [
      {
        shape,
        animate: item.animate,
        style: {
          animationDelay: `${item.delayMs}ms`,
          animationDuration: `${ELEMENT_DRAW_MS}ms`,
        },
      },
    ]
  }),
)
</script>

<template>
  <svg
    class="annotation-layer"
    :width="width"
    :height="height"
    :viewBox="`0 0 ${width} ${height}`"
    aria-hidden="true"
  >
    <g
      v-for="item in rendered"
      :key="item.shape.id"
      :class="[`ink-${item.shape.color}`, { 'is-drawing': item.animate }]"
      :style="item.style"
    >
      <path
        v-for="(d, index) in item.shape.paths"
        :key="index"
        class="annotation-path"
        :d="d"
        pathLength="1"
      />
      <text
        v-if="item.shape.label"
        class="annotation-label"
        :x="item.shape.label.x"
        :y="item.shape.label.y"
        :text-anchor="item.shape.label.anchor"
      >
        {{ item.shape.label.text }}
      </text>
    </g>
  </svg>
</template>

<style scoped>
.annotation-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: visible;
}

.annotation-path {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.annotation-label {
  fill: currentColor;
  font-family: var(--board-font);
  font-size: 22px;
}

.is-drawing .annotation-path {
  stroke-dasharray: 1;
  animation-name: draw;
  animation-duration: inherit;
  animation-delay: inherit;
  animation-timing-function: ease-in-out;
  animation-fill-mode: both;
}

.is-drawing .annotation-label {
  animation-name: fade-in;
  animation-duration: inherit;
  animation-delay: inherit;
  animation-fill-mode: both;
}

@keyframes draw {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .is-drawing .annotation-path,
  .is-drawing .annotation-label {
    animation: none;
  }
}
</style>
