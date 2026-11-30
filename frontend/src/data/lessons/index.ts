import type { Lesson } from '@/types/lesson'
import { englishPresentPerfect } from './english-present-perfect'
import { mathLinearEquation } from './math-linear-equation'

/** 內建範例課程：第 1 階段用來展示白板播放器，之後改由後端資料庫提供 */
export const sampleLessons: readonly Lesson[] = [mathLinearEquation, englishPresentPerfect]
