import type { Shape } from '../../types';
import type { journalPtBR } from './pt-BR';

export const journalEn = {
  eyebrow: 'Play',
  title: 'Journal',
  description: 'Every hunting day, newest first: achievements, games started and finished, plan milestones and your notes.',
  unlocks: { one: '{count} achievement', other: '{count} achievements' },
  more: '+{count}',
  started: 'Started',
  perfect: '100%',
  platinum: 'Platinum',
  milestone: 'Milestone',
  note: {
    add: 'Add note',
    edit: 'Edit note',
    label: 'Note for {day}',
    placeholder: 'How did it go? What stalled, what paid off…',
    save: 'Save',
    cancel: 'Cancel',
    saving: 'Saving…',
  },
  today: 'Today',
  todayEmpty: 'Nothing yet today.',
  loadMore: 'Load earlier days',
  end: 'Start of the journal.',
  empty: 'The journal starts with your first synced achievement.',
  errors: { load: 'Could not load the journal', save: 'Could not save the note' },
} satisfies Shape<typeof journalPtBR>;
