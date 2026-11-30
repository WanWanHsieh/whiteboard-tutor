import type { Lesson } from '@/types/lesson'

export const mathLinearEquation: Lesson = {
  id: 'sample-math-linear-equation',
  title: '解一元一次方程式',
  locale: 'zh-TW',
  subject: 'math',
  question: '怎麼解 2x + 3 = 11？',
  steps: [
    {
      id: 's1',
      narration: '先把題目寫在白板上：2x 加 3 等於 11，我們要找出 x 是多少。',
      elements: [
        { id: 'title', kind: 'text', content: '解方程式', row: 0, size: 'sm', color: 'blue' },
        { id: 'eq1', kind: 'math', latex: '2x + 3 = 11', row: 1, size: 'lg' },
      ],
    },
    {
      id: 's2',
      narration: '想讓 x 單獨留在左邊，先把加 3 去掉：等號兩邊同時減 3，得到 2x 等於 8。',
      elements: [
        { id: 'eq2', kind: 'math', latex: '2x = 8', row: 3, size: 'lg' },
        { id: 'arrow1', kind: 'arrow', from: 'eq1', to: 'eq2', label: '兩邊同減 3' },
      ],
    },
    {
      id: 's3',
      narration: '接著兩邊同時除以 2，就得到 x 等於 4。',
      elements: [
        { id: 'eq3', kind: 'math', latex: 'x = 4', row: 5, size: 'lg' },
        { id: 'arrow2', kind: 'arrow', from: 'eq2', to: 'eq3', label: '兩邊同除 2' },
      ],
    },
    {
      id: 's4',
      narration: '這就是答案，x 等於 4。',
      elements: [{ id: 'answer', kind: 'circle', target: 'eq3', label: '答案' }],
    },
    {
      id: 's5',
      narration: '最後驗算：把 4 代回原式，2 乘 4 加 3 剛好等於 11，答案正確。',
      elements: [
        {
          id: 'check-title',
          kind: 'text',
          content: '驗算',
          row: 1,
          col: 2,
          size: 'sm',
          color: 'blue',
        },
        { id: 'check', kind: 'math', latex: '2 \\times 4 + 3 = 11', row: 2, col: 2 },
        { id: 'check-mark', kind: 'underline', target: 'check', label: '正確 ✓', color: 'green' },
      ],
    },
  ],
}
