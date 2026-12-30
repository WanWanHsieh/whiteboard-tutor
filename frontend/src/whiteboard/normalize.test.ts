import { describe, expect, it } from 'vitest'
import { sampleLessons } from '@/data/lessons'
import { normalizeQuestion } from './normalize'

interface DemoFollowUpFile {
  lesson_question: string
  step_id: string
}

// 後端的示範追問：確認接在前端內建範例上的那幾題，問題與步驟都對得上
const followUpFiles = import.meta.glob<DemoFollowUpFile>(
  '../../../backend/app/demo_lessons/follow_ups/*.json',
  { eager: true, import: 'default' },
)

describe('normalizeQuestion', () => {
  it('ignores case, width, spacing and punctuation like the backend', () => {
    expect(normalizeQuestion('三角形面積怎麼算？')).toBe(normalizeQuestion(' 三角形面積怎麼算 ? '))
    expect(normalizeQuestion("What's the difference between A and AN?")).toBe(
      'whatsthedifferencebetweenaandan',
    )
    expect(normalizeQuestion('怎麼解 ２x＋３＝11?')).toBe('怎麼解2x+3=11')
  })

  // 期望值與後端 test_generators.py 的同名測試一致，兩邊規則才不會走樣
  it.each([
    ['1/2 − 1/3 怎麼算？', '1/2-1/3怎麼算'],
    ['1/2 × 1/3', '1/2×1/3'],
    ['x² - 5x + 6 = 0', 'x2-5x+6=0'],
    ['1.5 + 2.', '1.5+2'],
    ['½ + ⅓', '1/2+1/3'],
    ['x^2 = 4, ok?', 'x2=4ok'],
    ['-x² + 5(x + √6)%', '-x2+5(x+√6)%'],
    ['a/an — well-known', 'aanwellknown'],
  ])('keeps math operators: %s', (text, expected) => {
    expect(normalizeQuestion(text)).toBe(expected)
  })
})

describe('demo follow-ups for the built-in samples', () => {
  const files = Object.values(followUpFiles)

  it('loads the backend demo follow-ups', () => {
    expect(files.length).toBeGreaterThan(0)
  })

  it.each(sampleLessons.map((lesson) => [lesson.id, lesson] as const))(
    '%s has a follow-up on one of its steps',
    (_id, lesson) => {
      const matching = files.filter(
        (file) => normalizeQuestion(file.lesson_question) === normalizeQuestion(lesson.question),
      )
      expect(matching.length).toBeGreaterThan(0)
      const stepIds = lesson.steps.map((step) => step.id)
      for (const file of matching) expect(stepIds).toContain(file.step_id)
    },
  )
})
