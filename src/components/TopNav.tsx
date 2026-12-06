import { Link, useLocation } from 'react-router-dom';
import { useUserLevel } from '../hooks/useUserLevel';
import { useI18n } from '../i18n';
import { Logo } from './Logo';
import { LevelChip } from './LevelBadge';
import { SyncButton } from './SyncButton';
import { TabBar } from './TabBar';
import { NAV_GROUPS, groupOf } from './nav';

/*
 * Mobile only (<768px): a 48px topbar (brand, update, level), the active
 * group's pages as pills and the bottom TabBar. From 768px up every page,
 * update, level and profile live in the floating SideNav, and this header
 * is hidden by CSS.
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
