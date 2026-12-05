import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Library, PanelLeftClose, PanelLeftOpen, Sun, Trophy, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useUserLevel } from '../hooks/useUserLevel';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useI18n } from '../i18n';
import { Logo } from './Logo';
import { LevelChip } from './LevelBadge';
import { SyncButton } from './SyncButton';
import { ProfileMenu } from './ProfileMenu';
import { GROUP_ID, NAV_GROUPS, groupOf } from './nav';
import type { GroupId } from './nav';
import '../styles/sidenav.css';

const STORAGE_KEY = 'zenkuri-sidebar';

const GROUP_ICONS: Record<GroupId, LucideIcon> = {
  [GROUP_ID.TODAY]: Sun,
  [GROUP_ID.LIBRARY]: Library,
  [GROUP_ID.ACHIEVEMENTS]: Trophy,
  [GROUP_ID.COMMUNITY]: Users,
};

function readExpanded(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'expanded';
  } catch {
    return false;
  }
}

/**
 * Floating glass sidebar (>=768px): brand, the 4 navigation groups, then
 * update, level and profile at the bottom. Collapsed (64px) by default; it can
 * be expanded to 224px from 1100px up, and the choice is remembered. The
 * group's subnav stays at the top of the content stage (TopNav).
 */
export function SideNav() {
  const { user } = useAuth();
  const { t } = useI18n();
  const { level } = useUserLevel();
  const location = useLocation();
  const wide = useMediaQuery('(min-width: 1100px)');
  const [preferExpanded, setPreferExpanded] = useState(readExpanded);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const activeGroup = groupOf(location.pathname);
  const expanded = wide && preferExpanded;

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
    const next = !preferExpanded;
    setPreferExpanded(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? 'expanded' : 'collapsed');
    } catch {
      /* storage unavailable: keep it for this session only */
    }
  }

  const displayName = user?.displayName ?? t('shell.profile.fallbackName');

  return (
    <aside id="sidenav" className="sidenav glass no-print" data-expanded={expanded}>
      <Link to="/" aria-label={t('nav.aria.home')} className="sidenav-brand">
        {expanded ? <Logo size={28} withWordmark /> : <Logo size={32} withWordmark={false} />}
      </Link>

      <nav className="sidenav-nav" aria-label={t('nav.aria.main')}>
        {NAV_GROUPS.map((group) => {
          const Icon = GROUP_ICONS[group.id];
          const label = t(group.labelKey);
          return (
            <NavLink
              key={group.id}
              to={group.to}
              className="sidenav-item"
              aria-current={group.id === activeGroup ? 'page' : undefined}
              title={expanded ? undefined : label}
            >
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              <span className="sidenav-label">{label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="sidenav-foot">
        <SyncButton />
        {level && <LevelChip level={level} compact={!expanded} />}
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
    </aside>
  );
}
