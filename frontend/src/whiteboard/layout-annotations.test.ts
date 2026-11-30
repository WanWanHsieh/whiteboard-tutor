import { describe, expect, it } from 'vitest'
import { mathLinearEquation } from '@/data/lessons/math-linear-equation'
import { buildAnnotationShape, edgePoint, seedFromId } from './annotations'
import {
  BOARD_MIN_HEIGHT,
  BOARD_PADDING,
  COL_WIDTH,
  ROW_HEIGHT,
  boardHeightFor,
  positionOf,
  type Box,
} from './layout'

describe('layout', () => {
  it('places elements on a row/column grid', () => {
    expect(positionOf({ row: 0 })).toEqual({ x: BOARD_PADDING, y: BOARD_PADDING })
    expect(positionOf({ row: 2, col: 1 })).toEqual({
      x: BOARD_PADDING + COL_WIDTH,
      y: BOARD_PADDING + 2 * ROW_HEIGHT,
    })
  })

  it('keeps a minimum board height and grows with more rows', () => {
    expect(boardHeightFor(mathLinearEquation)).toBe(BOARD_MIN_HEIGHT)
    const tall = {
      ...mathLinearEquation,
      steps: [
        {
          id: 's',
          narration: '',
          elements: [{ id: 'x', kind: 'text' as const, content: 'x', row: 20 }],
        },
      ],
    }
    expect(boardHeightFor(tall)).toBe(BOARD_PADDING * 2 + 21 * ROW_HEIGHT)
  })
})

describe('annotations', () => {
  const top: Box = { x: 100, y: 100, width: 100, height: 40 }
  const bottom: Box = { x: 100, y: 300, width: 100, height: 40 }

  it('computes the border point toward another box', () => {
    expect(edgePoint(top, { x: 150, y: 320 }, 0)).toEqual({ x: 150, y: 140 })
    expect(edgePoint(top, { x: 150, y: 320 }, 8)).toEqual({ x: 150, y: 148 })
  })

  it('gives a stable seed for the same id', () => {
    expect(seedFromId('arrow1')).toBe(seedFromId('arrow1'))
    expect(seedFromId('arrow1')).toBeGreaterThan(0)
  })

  it('returns null until target boxes are measured', () => {
    const shape = buildAnnotationShape({ id: 'c', kind: 'circle', target: 'eq' }, new Map())
    expect(shape).toBeNull()
  })

  it('builds an arrow with a shaft, two head strokes and a side label', () => {
    const boxes = new Map([
      ['a', top],
      ['b', bottom],
    ])
    const shape = buildAnnotationShape(
      { id: 'arr', kind: 'arrow', from: 'a', to: 'b', label: 'minus 3' },
      boxes,
    )
    expect(shape?.color).toBe('blue')
    expect(shape?.paths.length).toBeGreaterThanOrEqual(3)
    expect(shape?.label).toMatchObject({ text: 'minus 3', anchor: 'start' })
  })

  it('defaults marks to red and keeps a custom color', () => {
    const boxes = new Map([['a', top]])
    expect(buildAnnotationShape({ id: 'm', kind: 'box', target: 'a' }, boxes)?.color).toBe('red')
    expect(
      buildAnnotationShape({ id: 'u', kind: 'underline', target: 'a', color: 'green' }, boxes)
        ?.color,
    ).toBe('green')
  })
})
