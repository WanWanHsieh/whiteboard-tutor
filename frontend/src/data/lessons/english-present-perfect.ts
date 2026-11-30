import type { Lesson } from '@/types/lesson'

export const englishPresentPerfect: Lesson = {
  id: 'sample-english-present-perfect',
  title: 'The present perfect',
  locale: 'en',
  subject: 'english',
  question: 'How do I use the present perfect?',
  steps: [
    {
      id: 's1',
      narration: 'The present perfect connects something in the past to right now.',
      elements: [
        {
          id: 'title',
          kind: 'text',
          content: 'Present perfect',
          row: 0,
          size: 'lg',
          color: 'blue',
        },
      ],
    },
    {
      id: 's2',
      narration:
        'It has three parts: a subject, then have or has, then the past participle of the verb.',
      elements: [
        { id: 'f-subject', kind: 'text', content: 'Subject', row: 1, col: 0 },
        { id: 'f-have', kind: 'text', content: 'have / has', row: 1, col: 1 },
        { id: 'f-v3', kind: 'text', content: 'past participle', row: 1, col: 2 },
        { id: 'box-have', kind: 'box', target: 'f-have', color: 'red' },
      ],
    },
    {
      id: 's3',
      narration: 'Here is an example. I, have, eaten breakfast. Each word fits one part.',
      elements: [
        { id: 'e-subject', kind: 'text', content: 'I', row: 3, col: 0, size: 'lg' },
        { id: 'e-have', kind: 'text', content: 'have', row: 3, col: 1, size: 'lg' },
        { id: 'e-v3', kind: 'text', content: 'eaten breakfast.', row: 3, col: 2, size: 'lg' },
        { id: 'a1', kind: 'arrow', from: 'f-subject', to: 'e-subject' },
        { id: 'a2', kind: 'arrow', from: 'f-have', to: 'e-have' },
        { id: 'a3', kind: 'arrow', from: 'f-v3', to: 'e-v3' },
      ],
    },
    {
      id: 's4',
      narration:
        'Eaten is the past participle of eat. The forms are eat, ate, eaten, and eaten sounds like this.',
      elements: [
        { id: 'u-v3', kind: 'underline', target: 'e-v3', label: '/ˈiːtn/', color: 'green' },
        { id: 'forms', kind: 'text', content: 'eat → ate → eaten', row: 5, col: 2, color: 'green' },
      ],
    },
    {
      id: 's5',
      narration: 'With he, she, or it, use has instead of have. She has visited Japan.',
      elements: [
        { id: 'e2', kind: 'text', content: 'She has visited Japan.', row: 6, col: 0, size: 'lg' },
        { id: 'box-e2', kind: 'box', target: 'e2', label: 'he / she / it → has', color: 'red' },
      ],
    },
  ],
}
