<script setup lang="ts">
import { computed, watch } from 'vue'
import {
  NConfigProvider,
  dateEnUS,
  dateZhTW,
  enUS,
  zhTW,
  type GlobalThemeOverrides,
} from 'naive-ui'
import { useI18n } from 'vue-i18n'
import AppHeader from '@/components/AppHeader.vue'
import LessonView from '@/views/LessonView.vue'

const { locale } = useI18n()

const naiveLocale = computed(() => (locale.value === 'zh-TW' ? zhTW : enUS))
const naiveDateLocale = computed(() => (locale.value === 'zh-TW' ? dateZhTW : dateEnUS))

const themeOverrides: GlobalThemeOverrides = {
  common: {
    primaryColor: '#2f6fdf',
    primaryColorHover: '#4a84ea',
    primaryColorPressed: '#2459b8',
    borderRadius: '8px',
  },
}

watch(
  locale,
  (value) => {
    document.documentElement.lang = value
  },
  { immediate: true },
)
</script>

<template>
  <NConfigProvider
    :locale="naiveLocale"
    :date-locale="naiveDateLocale"
    :theme-overrides="themeOverrides"
  >
    <div class="app-shell">
      <AppHeader />
      <main>
        <LessonView />
      </main>
    </div>
  </NConfigProvider>
</template>

<style scoped>
.app-shell {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 16px 48px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
</style>
