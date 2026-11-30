<script setup lang="ts">
import { NRadioButton, NRadioGroup } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { APP_LOCALES, saveLocale, type AppLocale } from '@/i18n'

const { t, locale } = useI18n()

const localeLabels: Record<AppLocale, string> = { 'zh-TW': '中文', en: 'English' }

function onLocaleChange(value: AppLocale) {
  locale.value = value
  saveLocale(value)
}
</script>

<template>
  <header class="app-header">
    <div>
      <h1 class="app-title">{{ t('app.title') }}</h1>
      <p class="app-tagline">{{ t('app.tagline') }}</p>
    </div>
    <NRadioGroup
      :value="locale"
      size="small"
      :aria-label="t('app.language')"
      @update:value="onLocaleChange"
    >
      <NRadioButton v-for="code in APP_LOCALES" :key="code" :value="code" :lang="code">
        {{ localeLabels[code] }}
      </NRadioButton>
    </NRadioGroup>
  </header>
</template>

<style scoped>
.app-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.app-title {
  margin: 0;
  font-size: 26px;
  font-weight: 600;
}

.app-tagline {
  margin: 4px 0 0;
  color: var(--text-secondary);
}
</style>
