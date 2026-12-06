import type { Shape } from '../../types';
import type { navPtBR } from './pt-BR';

export const navEn = {
  groups: {
    today: 'Today',
    library: 'Library',
    achievements: 'Achievements',
    community: 'Community',
  },
  short: {
    today: 'Today',
    library: 'Library',
    achievements: 'Trophies',
    community: 'Community',
    profile: 'Profile',
  },
  items: {
    today: 'Today',
    plan: 'Plan',
    journal: 'Journal',
    games: 'Games',
    collections: 'Collections',
    hall: 'Hall',
    stats: 'Statistics',
    rankings: 'Rankings',
    almanac: 'Almanac',
    community: 'Community',
    sagas: 'Sagas',
    tutorials: 'Tutorials',
    settings: 'Settings',
  },
  /** Sidebar section labels (expanded sidebar only). */
  sections: {
    play: 'Play',
    library: 'Library',
    achievements: 'Achievements',
    social: 'Social',
  },
  aria: {
    main: 'Main navigation',
    section: 'Section',
    home: 'Zenkuri — Today',
  },
} satisfies Shape<typeof navPtBR>;
