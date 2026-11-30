import { describe, expect, it } from 'vitest'
import { sampleLessons } from '@/data/lessons'
import type { Lesson } from '@/types/lesson'
import { MAX_COL, MAX_ROW } from './layout'
import { validateLesson } from './validate'

function lessonWith(steps: Lesson['steps']): Lesson {
  return { id: 'l', title: 't', locale: 'en', subject: 'math', question: 'q', steps }
}

describe('validateLesson', () => {
  it.each(sampleLessons.map((l) => [l.id, l] as const))('accepts sample lesson %s', (_, lesson) => {
    expect(validateLesson(lesson)).toEqual([])
  })

  it('rejects an empty lesson', () => {
    expect(validateLesson(lessonWith([]))).toContain('lesson has no steps')
  })

  it('rejects duplicate ids', () => {
    const errors = validateLesson(
      lessonWith([
        {
          id: 's1',
          narration: '',
          elements: [
            { id: 'a', kind: 'text', content: 'x', row: 0 },
            { id: 'a', kind: 'text', content: 'y', row: 1 },
          ],
        },
      ]),
    )
    expect(errors).toEqual(['step 1: duplicate element id "a"'])
  })

  it('rejects annotations that point to later or missing elements', () => {
    const errors = validateLesson(
      lessonWith([
        {
          id: 's1',
          narration: '',
          elements: [
            { id: 'mark', kind: 'circle', target: 'later' },
            { id: 'later', kind: 'text', content: 'x', row: 0 },
            { id: 'arrow', kind: 'arrow', from: 'later', to: 'missing' },
          ],
        },
      ]),
    )
    expect(errors).toEqual([
      'step 1: "mark" refers to unknown or later element "later"',
      'step 1: "arrow" refers to unknown or later element "missing"',
    ])
  })

  it('rejects duplicate step ids, self-pointing arrows and overlapping cells', () => {
    const errors = validateLesson(
      lessonWith([
        { id: 's', narration: '', elements: [{ id: 'a', kind: 'text', content: 'x', row: 0 }] },
        {
          id: 's',
          narration: '',
          elements: [
            { id: 'b', kind: 'math', latex: 'y', row: 0, col: 0 },
            { id: 'arr', kind: 'arrow', from: 'a', to: 'a' },
          ],
        },
      ]),
    )
    expect(errors).toEqual([
      'step 2: duplicate step id "s"',
      'step 2: element "b" overlaps "a" at row 0, col 0',
      'step 2: arrow "arr" points to itself',
    ])
  })

  it('rejects rows and columns outside the board', () => {
    const errors = validateLesson(
      lessonWith([
        {
          id: 's1',
          narration: '',
          elements: [{ id: 'a', kind: 'text', content: 'x', row: MAX_ROW + 1, col: MAX_COL + 1 }],
        },
      ]),
    )
    expect(errors).toEqual([
      'step 1: element "a" has invalid row',
      'step 1: element "a" has invalid col',
    ])
  })

  it('rejects negative or fractional rows', () => {
    const errors = validateLesson(
      lessonWith([
        {
          id: 's1',
          narration: '',
          elements: [{ id: 'a', kind: 'text', content: 'x', row: -1, col: 0.5 }],
        },
      ]),
    )
    expect(errors).toEqual([
      'step 1: element "a" has invalid row',
      'step 1: element "a" has invalid col',
    ])
  })
})
