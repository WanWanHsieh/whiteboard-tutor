import type zhTW from './zh-TW'

const en: typeof zhTW = {
  app: {
    title: 'Whiteboard Tutor',
    tagline: 'Ask a question and watch AI explain it step by step on a whiteboard',
    language: 'Language',
  },
  lesson: {
    pick: 'Choose a sample lesson',
    option: '{title} ({subject})',
    question: 'Question',
    subject: { math: 'Math', english: 'English' },
    locale: { 'zh-TW': 'Chinese', en: 'English' },
  },
  player: {
    play: 'Play',
    pause: 'Pause',
    replay: 'Replay',
    prev: 'Previous',
    next: 'Next',
    progress: 'Step {current} of {total}',
    ready: 'Press play to start',
    steps: 'Steps',
  },
}

export default en
