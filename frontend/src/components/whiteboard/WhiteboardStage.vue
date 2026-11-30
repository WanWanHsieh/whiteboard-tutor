<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { isContentElement, type AnnotationElement, type ContentElement } from '@/types/lesson'
import { BOARD_WIDTH, type Box } from '@/whiteboard/layout'
import type { DrawItem, VisibleElement } from '@/whiteboard/playback'
import AnnotationLayer from './AnnotationLayer.vue'
import BoardContentItem from './BoardContentItem.vue'

const { elements, height } = defineProps<{
  elements: VisibleElement[]
  /** 白板邏輯高度（px） */
  height: number
}>()

const MAX_SCALE = 1.25

const frameRef = useTemplateRef<HTMLDivElement>('frame')
const stageRef = useTemplateRef<HTMLDivElement>('stage')
const scale = shallowRef(1)
const boxes = shallowRef<ReadonlyMap<string, Box>>(new Map())

const contentItems = computed(() =>
  elements.flatMap((v): DrawItem<ContentElement>[] =>
    isContentElement(v.element)
      ? [{ element: v.element, animate: v.animate, delayMs: v.delayMs }]
      : [],
  ),
)

const annotationItems = computed(() =>
  elements.flatMap((v): DrawItem<AnnotationElement>[] =>
    isContentElement(v.element)
      ? []
      : [{ element: v.element, animate: v.animate, delayMs: v.delayMs }],
  ),
)

const frameStyle = computed(() => ({ height: `${height * scale.value}px` }))
const stageStyle = computed(() => ({
  width: `${BOARD_WIDTH}px`,
  height: `${height}px`,
  transform: `scale(${scale.value})`,
}))

/** 量測內容元素的實際位置與大小（不受 transform 縮放影響），供標註定位 */
function measure() {
  const stage = stageRef.value
  if (!stage) return
  const next = new Map<string, Box>()
  stage.querySelectorAll<HTMLElement>('[data-el-id]').forEach((node) => {
    const id = node.dataset.elId
    if (!id) return
    next.set(id, {
      x: node.offsetLeft,
      y: node.offsetTop,
      width: node.offsetWidth,
      height: node.offsetHeight,
    })
  })
  boxes.value = next
}

watch(() => contentItems.value.map((item) => item.element.id).join('|'), measure, {
  flush: 'post',
})

let resizeObserver: ResizeObserver | undefined

onMounted(() => {
  measure()
  // KaTeX、手寫字型可能在數學式出現後才開始下載；每批字型載入完成都重新量測，避免標註偏位
  document.fonts?.addEventListener('loadingdone', measure)

  const frame = frameRef.value
  if (!frame) return
  resizeObserver = new ResizeObserver(([entry]) => {
    if (entry) scale.value = Math.min(entry.contentRect.width / BOARD_WIDTH, MAX_SCALE)
  })
  resizeObserver.observe(frame)
})

onBeforeUnmount(() => {
  document.fonts?.removeEventListener('loadingdone', measure)
  resizeObserver?.disconnect()
})
</script>

<template>
  <div ref="frame" class="board-frame" :style="frameStyle">
    <div ref="stage" class="board-stage" :style="stageStyle">
      <BoardContentItem
        v-for="item in contentItems"
        :key="item.element.id"
        :element="item.element"
        :animate="item.animate"
        :delay-ms="item.delayMs"
      />
      <AnnotationLayer
        :items="annotationItems"
        :boxes="boxes"
        :width="BOARD_WIDTH"
        :height="height"
      />
    </div>
  </div>
</template>

<style scoped>
.board-frame {
  position: relative;
  width: 100%;
  overflow: hidden;
  border-radius: 12px;
  background: var(--board-bg);
  box-shadow:
    inset 0 0 0 1px var(--board-edge),
    0 1px 2px rgb(0 0 0 / 6%);
}

.board-stage {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: top left;
  color: var(--ink-ink);
}
</style>
