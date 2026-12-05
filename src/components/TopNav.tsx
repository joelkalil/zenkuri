import { Link, useLocation } from 'react-router-dom';
import { useUserLevel } from '../hooks/useUserLevel';
import { useI18n } from '../i18n';
import { Logo } from './Logo';
import { LevelChip } from './LevelBadge';
import { SyncButton } from './SyncButton';
import { TabBar } from './TabBar';
import { NAV_GROUPS, groupOf } from './nav';

/*
 * Top of the content stage: the active group's subnav as pills. On mobile
 * (<768px) a 48px topbar (brand, update, level) sits above it and the groups
 * move to the bottom TabBar; from 768px up the groups, update, level and
 * profile live in the floating SideNav.
 */
export function TopNav() {
  const { t } = useI18n();
  const { level } = useUserLevel();
  const location = useLocation();
  const activeGroup = groupOf(location.pathname);
  const group = NAV_GROUPS.find((item) => item.id === activeGroup);

  return (
    <>
      <header className="shell-head no-print">
        <div className="topbar">
          <div className="topbar-start">
            <Link to="/" aria-label={t('nav.aria.home')} className="brand-link">
              <Logo size={28} withWordmark={false} />
            </Link>
          </div>
          <div className="topbar-actions">
            <SyncButton />
            {level && <LevelChip level={level} />}
          </div>
        </div>
        {group && (
          <nav className="subnav" aria-label={t('nav.aria.section')}>
            {group.items.map((item) => {
              const active = item.isActive(location.pathname, location.search);
              return (
                <Link key={item.to} to={item.to} className="subnav-link" aria-current={active ? 'page' : undefined}>
                  {t(item.labelKey)}
                </Link>
              );
            })}
          </nav>
        )}
      </header>
      <TabBar activeGroup={activeGroup} />
    </>
  );
}
