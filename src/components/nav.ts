import type { StringKey } from '../i18n/types';

/*
 * Navigation map. NAV_GROUPS (4 groups + their pages) drives the mobile tab
 * bar and the mobile subnav pills. NAV_SECTIONS is the same set of pages,
 * flattened for the desktop sidebar: one link per page, with section labels.
 * /game/* belongs to Library (Games); /settings and /tutoriais sit in the
 * sidebar footer. Route paths stay in Portuguese; only labels are translated.
 */
export const GROUP_ID = {
  TODAY: 'hoje',
  LIBRARY: 'biblioteca',
  ACHIEVEMENTS: 'conquistas',
  COMMUNITY: 'comunidade',
} as const;

export type GroupId = (typeof GROUP_ID)[keyof typeof GROUP_ID];

export interface NavItem {
  to: string;
  /** message key of the visible label */
  labelKey: StringKey;
  isActive: (pathname: string, search: string) => boolean;
}

export interface NavGroup {
  id: GroupId;
  /** message key of the full label (desktop) */
  labelKey: StringKey;
  /** message key of the short label (mobile tab bar, five tabs in 390px) */
  shortKey: StringKey;
  to: string;
  items: NavItem[];
}

function isSagasPath(pathname: string): boolean {
  return pathname === '/sagas' || pathname.startsWith('/sagas/');
}

function isCollectionsView(search: string): boolean {
  return new URLSearchParams(search).get('view') === 'collections';
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: GROUP_ID.TODAY,
    labelKey: 'nav.groups.today',
    shortKey: 'nav.short.today',
    to: '/',
    items: [
      { to: '/', labelKey: 'nav.items.today', isActive: (pathname) => pathname === '/' },
      { to: '/plano', labelKey: 'nav.items.plan', isActive: (pathname) => pathname === '/plano' || pathname === '/backlog' },
      { to: '/diario', labelKey: 'nav.items.journal', isActive: (pathname) => pathname === '/diario' },
    ],
  },
  {
    id: GROUP_ID.LIBRARY,
    labelKey: 'nav.groups.library',
    shortKey: 'nav.short.library',
    to: '/library',
    items: [
      { to: '/library', labelKey: 'nav.items.games', isActive: (pathname, search) => (pathname === '/library' && !isCollectionsView(search)) || pathname.startsWith('/game/') },
      { to: '/library?view=collections', labelKey: 'nav.items.collections', isActive: (pathname, search) => pathname === '/library' && isCollectionsView(search) },
      { to: '/sagas', labelKey: 'nav.items.sagas', isActive: (pathname) => isSagasPath(pathname) },
    ],
  },
  {
    id: GROUP_ID.ACHIEVEMENTS,
    labelKey: 'nav.groups.achievements',
    shortKey: 'nav.short.achievements',
    to: '/hall',
    items: [
      { to: '/hall', labelKey: 'nav.items.hall', isActive: (pathname) => pathname === '/hall' },
      { to: '/estatisticas', labelKey: 'nav.items.stats', isActive: (pathname) => pathname === '/estatisticas' },
      { to: '/rankings', labelKey: 'nav.items.rankings', isActive: (pathname) => pathname === '/rankings' },
      { to: '/almanaque', labelKey: 'nav.items.almanac', isActive: (pathname) => pathname === '/almanaque' },
    ],
  },
  {
    id: GROUP_ID.COMMUNITY,
    labelKey: 'nav.groups.community',
    shortKey: 'nav.short.community',
    to: '/comunidade',
    items: [
      { to: '/comunidade', labelKey: 'nav.items.community', isActive: (pathname) => pathname === '/comunidade' },
    ],
  },
];

export function groupOf(pathname: string): GroupId | null {
  if (pathname === '/' || pathname === '/plano' || pathname === '/backlog' || pathname === '/diario') return GROUP_ID.TODAY;
  if (pathname === '/library' || pathname.startsWith('/game/') || isSagasPath(pathname)) return GROUP_ID.LIBRARY;
  if (pathname === '/hall' || pathname === '/rankings' || pathname === '/almanaque' || pathname === '/estatisticas') return GROUP_ID.ACHIEVEMENTS;
  if (pathname === '/comunidade') return GROUP_ID.COMMUNITY;
  return null;
}

/** Sidebar footer pages (outside the four groups). */
export const NAV_FOOTER: NavItem[] = [
  { to: '/tutoriais', labelKey: 'nav.items.tutorials', isActive: (pathname) => pathname === '/tutoriais' },
  { to: '/settings', labelKey: 'nav.items.settings', isActive: (pathname) => pathname === '/settings' },
];
