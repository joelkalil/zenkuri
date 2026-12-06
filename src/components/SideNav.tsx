import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookMarked, CalendarDays, CalendarRange, ChartColumn, Gamepad2, GraduationCap, Layers, ListOrdered, NotebookPen, PanelLeftClose, PanelLeftOpen, Settings, Sun, Trophy, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useUserLevel } from '../hooks/useUserLevel';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useI18n } from '../i18n';
import { Logo } from './Logo';
import { LevelChip } from './LevelBadge';
import { SyncButton } from './SyncButton';
import { ProfileMenu } from './ProfileMenu';
import { GROUP_ID, NAV_FOOTER, NAV_GROUPS } from './nav';
import type { GroupId, NavItem } from './nav';
import type { StringKey } from '../i18n/types';
import '../styles/sidenav.css';

const STORAGE_KEY = 'zenkuri-sidebar';

const SECTION_LABELS: Record<GroupId, StringKey> = {
  [GROUP_ID.TODAY]: 'nav.sections.play',
  [GROUP_ID.LIBRARY]: 'nav.sections.library',
  [GROUP_ID.ACHIEVEMENTS]: 'nav.sections.achievements',
  [GROUP_ID.COMMUNITY]: 'nav.sections.social',
};

/** One icon per page, keyed by route. */
const ITEM_ICONS: Record<string, LucideIcon> = {
  '/': Sun,
  '/plano': CalendarRange,
  '/diario': NotebookPen,
  '/library': Gamepad2,
  '/library?view=collections': Layers,
  '/sagas': BookMarked,
  '/hall': Trophy,
  '/estatisticas': ChartColumn,
  '/rankings': ListOrdered,
  '/almanaque': CalendarDays,
  '/comunidade': Users,
  '/tutoriais': GraduationCap,
  '/settings': Settings,
};

/** Saved choice, or null when the user never toggled (then width decides). */
function readExpanded(): boolean | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'expanded' ? true : saved === 'collapsed' ? false : null;
  } catch {
    return null;
  }
}

/**
 * Floating glass sidebar (>=768px): brand, every page as one flat list split
 * into four labelled sections, then tutorials, settings, update, level and
 * profile at the bottom. It can expand (224px) from 1100px up and starts
 * expanded from 1440px; a manual toggle is remembered. Collapsed (64px), the
 * section labels become dividers and each icon carries a tooltip.
 */
export function SideNav() {
  const { user } = useAuth();
  const { t } = useI18n();
  const { level } = useUserLevel();
  const location = useLocation();
  const wide = useMediaQuery('(min-width: 1100px)');
  const roomy = useMediaQuery('(min-width: 1440px)');
  const [preferExpanded, setPreferExpanded] = useState(readExpanded);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const expanded = wide && (preferExpanded ?? roomy);

  useEffect(() => {
    setProfileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!profileOpen) return;
    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !profileRef.current?.contains(event.target)) setProfileOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setProfileOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [profileOpen]);

  function toggle() {
    const next = !expanded;
    setPreferExpanded(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? 'expanded' : 'collapsed');
    } catch {
      /* storage unavailable: keep it for this session only */
    }
  }

  const displayName = user?.displayName ?? t('shell.profile.fallbackName');

  function renderItem(item: NavItem) {
    const Icon = ITEM_ICONS[item.to] ?? Sun;
    const label = t(item.labelKey);
    const active = item.isActive(location.pathname, location.search);
    return (
      <Link
        key={item.to}
        to={item.to}
        className="sidenav-item"
        aria-current={active ? 'page' : undefined}
        title={expanded ? undefined : label}
      >
        <Icon size={19} strokeWidth={1.75} aria-hidden="true" />
        <span className="sidenav-label">{label}</span>
      </Link>
    );
  }

  return (
    <aside id="sidenav" className="sidenav glass no-print" data-expanded={expanded}>
      <Link to="/" aria-label={t('nav.aria.home')} className="sidenav-brand">
        {expanded ? <Logo size={28} withWordmark /> : <Logo size={32} withWordmark={false} />}
      </Link>

      <nav className="sidenav-nav" aria-label={t('nav.aria.main')}>
        {NAV_GROUPS.map((group) => (
          <div key={group.id} className="sidenav-section" role="group" aria-labelledby={`sidenav-sec-${group.id}`}>
            <span id={`sidenav-sec-${group.id}`} className="sidenav-section-label">{t(SECTION_LABELS[group.id])}</span>
            {group.items.map((item) => renderItem(item))}
          </div>
        ))}
      </nav>

      <div className="sidenav-foot">
        {NAV_FOOTER.map((item) => renderItem(item))}
        <SyncButton />
        {level && <LevelChip level={level} compact={!expanded} />}
        <div className="sidenav-foot-row">
          <div
            ref={profileRef}
            className="profile-control"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setProfileOpen(false);
            }}
          >
            <button
              ref={triggerRef}
              type="button"
              className="sidenav-item sidenav-profile"
              aria-label={t('shell.profile.openMenu')}
              aria-haspopup="true"
              aria-expanded={profileOpen}
              aria-controls="profile-panel"
              title={expanded ? undefined : displayName}
              onClick={() => setProfileOpen(!profileOpen)}
            >
              <span className="profile-avatar">{(user?.displayName ?? 'Z').charAt(0).toUpperCase()}</span>
              <span className="sidenav-label">{displayName}</span>
            </button>
            {profileOpen && (
              <div id="profile-panel" className="popover profile-panel">
                <ProfileMenu onNavigate={() => setProfileOpen(false)} />
              </div>
            )}
          </div>
          {wide && (
            <button
              type="button"
              className="sidenav-item sidenav-toggle"
              aria-controls="sidenav"
              aria-expanded={expanded}
              aria-label={expanded ? t('shell.sidebar.collapse') : t('shell.sidebar.expand')}
              title={expanded ? t('shell.sidebar.collapse') : t('shell.sidebar.expand')}
              onClick={toggle}
            >
              {expanded ? <PanelLeftClose size={18} strokeWidth={1.75} aria-hidden="true" /> : <PanelLeftOpen size={18} strokeWidth={1.75} aria-hidden="true" />}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
