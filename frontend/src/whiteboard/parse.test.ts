import { describe, expect, it } from 'vitest'
import { mathLinearEquation } from '@/data/lessons/math-linear-equation'
import { LessonFormatError, parseLesson } from './parse'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

describe('parseLesson', () => {
  it('accepts a valid lesson', () => {
    const data = clone(mathLinearEquation)
    expect(parseLesson(data)).toEqual(data)
  })

  it.each([
    ['not an object', 'hello'],
    ['unknown locale', { ...clone(mathLinearEquation), locale: 'fr' }],
    ['missing steps', { ...clone(mathLinearEquation), steps: undefined }],
  ])('rejects %s', (_, data) => {
    expect(() => parseLesson(data)).toThrow(LessonFormatError)
  })

  it('rejects an element with the wrong field types', () => {
    const data = clone(mathLinearEquation) as unknown as {
      steps: { elements: Record<string, unknown>[] }[]
    }
    data.steps[0]!.elements[0]!.row = '1'
    expect(() => parseLesson(data)).toThrow('step 1 has an invalid structure')
  })

  it('rejects an unknown element kind', () => {
    const data = clone(mathLinearEquation) as unknown as {
      steps: { elements: Record<string, unknown>[] }[]
    }
    data.steps[0]!.elements.push({ id: 'img', kind: 'image', src: 'x' })
    expect(() => parseLesson(data)).toThrow(LessonFormatError)
  })

  it('rejects scripts that break the layout rules', () => {
    const data = clone(mathLinearEquation)
    data.steps[1]!.elements.push({ id: 'eq1', kind: 'text', content: 'dup', row: 9 })
    expect(() => parseLesson(data)).toThrow('duplicate element id')
  })
})
