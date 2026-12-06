import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fetchStats } from '../lib/api';
import { PLATFORM_META } from '../lib/platforms';
import { useSteam } from '../context/SteamContext';
import { useBackdropArt } from '../context/BackdropContext';
import { SectionHead } from '../components/SectionHead';
import { BarList, ColumnChart, LineChart, WeekHourGrid } from '../components/charts/Charts';
import { useI18n, useT } from '../i18n';
import { monthShortName } from '../i18n/format';
import { useErrorMessage } from '../i18n/useErrorMessage';
import type { StatsPayload } from '../types/stats';
import '../styles/estatisticas.css';

const TABS = ['overview', 'rarity', 'rhythm', 'platforms'] as const;
type Tab = (typeof TABS)[number];

function isTab(value: string | null): value is Tab {
  return (TABS as readonly string[]).includes(value ?? '');
}

/** Monday-first short weekday names in the active locale. */
function weekdayNames(locale: string): string[] {
  // 2024-01-01 was a Monday
  return Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(Date.UTC(2024, 0, 1 + i)).replace('.', ''),
  );
}

export default function Stats() {
  const t = useT('stats');
  const { locale, formatNumber, formatDate } = useI18n();
  const describe = useErrorMessage();
  const { games } = useSteam();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: Tab = isTab(searchParams.get('tab')) ? (searchParams.get('tab') as Tab) : 'overview';
  const [stats, setStats] = useState<StatsPayload | null>(null);
  const [failure, setFailure] = useState<unknown>(null);

  useEffect(() => {
    fetchStats().then(setStats).catch(setFailure);
  }, []);

  const gameById = useMemo(() => new Map(games.map((game) => [game.appid, game])), [games]);
  const topGame = stats?.topPlaytime[0] ? gameById.get(stats.topPlaytime[0].gameId) : undefined;
  useBackdropArt(topGame?.heroUrl || topGame?.coverUrl || null);

  const n = (value: number) => formatNumber(value);
  const pct = (value: number) => `${formatNumber(value, { maximumFractionDigits: 1 })}%`;
  const dayLabel = (day: string) => formatDate(Date.parse(`${day}T12:00:00Z`), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const monthLabel = (month: string) => {
    const [y, m] = month.split('-').map(Number);
    return m === 1 ? String(y) : monthShortName(locale, m - 1);
  };
  /** Long series: one tick per year (January) so labels never repeat; the tooltip keeps month + year. */
  const trendPoint = (month: string, value: number, length: number) => {
    const [y, m] = month.split('-').map(Number);
    const label = `${monthShortName(locale, m - 1)} ${y}`;
    return length > 18 ? { label, value, tick: m === 1 ? String(y) : '' } : { label: monthLabel(month), value };
  };

  function selectTab(next: Tab) {
    setSearchParams(next === 'overview' ? {} : { tab: next }, { replace: true });
  }

  const header = (
    <header className="st-head">
      <div className="page-head">
        <div>
          <span className="page-eyebrow">{t('eyebrow')}</span>
          <h1 className="page-title">{t('title')}</h1>
          <p className="page-desc">{t('description')}</p>
        </div>
      </div>
      <div className="tabs-bar">
        <div className="subtabs" role="group" aria-label={t('tabsLabel')}>
          {TABS.map((id) => (
            <button key={id} type="button" className="subtab" aria-pressed={tab === id} onClick={() => selectTab(id)}>{t(`tabs.${id}`)}</button>
          ))}
        </div>
      </div>
    </header>
  );

  if (failure) {
    return (
      <div className={tab === 'rarity' ? 'page page-panels st st-rarity' : 'page page-panels st'}>
        {header}
        <p role="alert" className="text-sm text-zk-danger">{t('errors.load')}: {describe(failure)}</p>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="page page-panels st" aria-busy="true">
        {header}
        <div className="st-kpis">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="st-kpi"><span className="block h-8 w-24 bg-glass-fill motion-safe:animate-pulse" /></div>)}</div>
      </div>
    );
  }

  if (stats.totals.unlocks === 0) {
    return (
      <div className="page page-panels st">
        {header}
        <div className="empty-state"><p>{t('empty')}</p><Link to="/settings?tab=connections" className="btn btn-primary">{t('tabs.platforms')}</Link></div>
      </div>
    );
  }

  const { totals, streak } = stats;
  const kpis = (
    <dl className="st-kpis" aria-label={t('tabs.overview')}>
      <div className="st-kpi"><dt>{t('kpi.unlocks')}</dt><dd>{n(totals.unlocks)}</dd></div>
      <div className="st-kpi"><dt>{t('kpi.perfect')}</dt><dd>{n(totals.gamesPerfect)}</dd><span className="st-kpi-hint">{n(totals.platinums)} {t('kpi.platinums').toLowerCase()}</span></div>
      <div className="st-kpi"><dt>{t('kpi.avgCompletion')}</dt><dd>{pct(totals.avgCompletion)}</dd><span className="st-kpi-hint">{t('kpi.avgCompletionHint', { count: n(totals.gamesStarted) })}</span></div>
      <div className="st-kpi"><dt>{t('kpi.streak')}</dt><dd>{t.plural('days', streak.current)}</dd><span className="st-kpi-hint">{t('kpi.streakHint', { count: n(streak.longest) })}</span></div>
      <div className="st-kpi"><dt>{t('kpi.ultraRare')}</dt><dd>{n(totals.ultraRare)}</dd><span className="st-kpi-hint">{t('kpi.ultraRareHint')}</span></div>
      <div className="st-kpi"><dt>{t('kpi.rarityPoints')}</dt><dd>{n(totals.rarityPoints)}</dd><span className="st-kpi-hint">{t('kpi.rarityPointsHint')}</span></div>
      <div className="st-kpi"><dt>{t('kpi.playtime')}</dt><dd>{n(totals.playtimeHours)}</dd></div>
      <div className="st-kpi"><dt>{t('kpi.activeDays')}</dt><dd>{n(totals.activeDays)}</dd></div>
    </dl>
  );

  const recent = stats.monthly.slice(-24);

  return (
    <div className="page page-panels st">
      {header}
      {kpis}

      {tab === 'overview' && (
        <>
          <section className="st-half">
            <SectionHead number="01" title={t('overview.monthly')} sub={t('overview.monthlySub')} />
            <ColumnChart
              ariaLabel={t('overview.monthly')}
              data={recent.map((m) => ({ label: monthLabel(m.month), value: m.unlocks, title: `${m.month}: ${n(m.unlocks)} · ${n(m.completions)} ✓` }))}
              marks={recent.map((m) => m.completions)}
              labelEvery={3}
            />
            <p className="st-foot">
              {stats.busiestDay && t('overview.busiest', { day: dayLabel(stats.busiestDay.day), count: n(stats.busiestDay.count) })}
              {streak.longestStart && streak.longestEnd && <> · {t('overview.longest', { start: dayLabel(streak.longestStart), end: dayLabel(streak.longestEnd) })}</>}
            </p>
          </section>
          <section className="st-half">
            <SectionHead number="02" title={t('overview.trend')} sub={t('overview.trendSub')} />
            <LineChart
              ariaLabel={t('overview.trend')}
              data={stats.monthly.map((m) => trendPoint(m.month, m.avgCompletion, stats.monthly.length))}
              labelEvery={Math.max(1, Math.ceil(stats.monthly.length / 8))}
              domain={[0, 100]}
              format={pct}
            />
          </section>
          <section>
            <SectionHead number="03" title={t('overview.years')} />
            <table className="st-table">
              <thead><tr><th scope="col">{t('overview.yearCol')}</th><th scope="col" className="r">{t('overview.unlocksCol')}</th><th scope="col" className="r">{t('overview.completionsCol')}</th><th scope="col" aria-hidden="true" /></tr></thead>
              <tbody>
                {[...stats.years].reverse().map((year) => {
                  const max = Math.max(1, ...stats.years.map((y) => y.unlocks));
                  return (
                    <tr key={year.year}>
                      <th scope="row"><Link to={`/almanaque?ano=${year.year}`}>{year.year}</Link></th>
                      <td className="num r">{n(year.unlocks)}</td>
                      <td className="num r">{n(year.completions)}</td>
                      <td className="st-table-bar" aria-hidden="true"><span style={{ width: `${(year.unlocks / max) * 100}%` }} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </>
      )}

      {tab === 'rarity' && (
        <>
          <section className="st-half">
            <SectionHead number="01" title={t('rarity.bands')} sub={t('rarity.bandsSub')} />
            <BarList
              ariaLabel={t('rarity.bands')}
              data={stats.rarityBands.map((band) => ({ label: t(`rarity.band.${band.id}`), value: band.count }))}
              format={n}
            />
            {stats.rarityUnknown > 0 && <p className="st-foot">{t('rarity.unknown', { count: n(stats.rarityUnknown) })}</p>}
          </section>
          <section className="st-half">
            <SectionHead number="02" title={t('rarity.rarest')} />
            <ol className="st-rarest">
              {stats.rarest.map((item, index) => (
                <li key={`${item.gameId}-${item.t}-${index}`}>
                  <Link to={`/game/${item.gameId}`} className="st-rare-row">
                    <span className="n">{index + 1}</span>
                    {item.icon ? <img src={item.icon} alt="" loading="lazy" /> : <span className="st-rare-ph" />}
                    <span className="min-w-0">
                      <span className="t">{item.title}</span>
                      <span className="g"><img src={PLATFORM_META[item.platform].logo} alt="" />{item.gameName}</span>
                    </span>
                    <span className="p num" title={t('rarity.of')}>{pct(item.rarity ?? 0)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}

      {tab === 'rhythm' && (
        <>
          <section>
            <SectionHead number="01" title={t('rhythm.heat')} sub={t('rhythm.heatSub')} />
            <WeekHourGrid grid={stats.weekHour} weekdayLabels={weekdayNames(locale)} ariaLabel={t('rhythm.heatSub')} />
          </section>
          <section className="st-half">
            <SectionHead number="02" title={t('rhythm.distribution')} />
            <ColumnChart
              ariaLabel={t('rhythm.distribution')}
              data={stats.completionBuckets.map((count, i) => ({ label: i === 10 ? '100' : `${i * 10}`, value: count, title: `${i === 10 ? '100%' : `${i * 10}–${i * 10 + 9}%`}: ${n(count)}` }))}
            />
          </section>
          <section className="st-half">
            <SectionHead number="03" title={t('rhythm.timeTo100')} sub={stats.medianDaysTo100 !== null ? t('rhythm.timeTo100Sub', { median: t.plural('days', Math.round(stats.medianDaysTo100)) }) : undefined} />
            <div className="st-two">
              <div>
                <h3 className="micro">{t('rhythm.fastest')}</h3>
                <BarList ariaLabel={t('rhythm.fastest')} data={stats.timeTo100.slice(0, 8).map((g) => ({ label: g.title, value: g.days, hint: g.hours ? t('rhythm.hours', { count: n(g.hours) }) : undefined }))} format={(v) => t.plural('days', v)} />
              </div>
              <div>
                <h3 className="micro">{t('rhythm.slowest')}</h3>
                <BarList ariaLabel={t('rhythm.slowest')} data={[...stats.timeTo100].reverse().slice(0, 8).map((g) => ({ label: g.title, value: g.days, hint: g.hours ? t('rhythm.hours', { count: n(g.hours) }) : undefined }))} format={(v) => t.plural('days', v)} />
              </div>
            </div>
          </section>
        </>
      )}

      {tab === 'platforms' && (
        <>
          <section>
            <SectionHead number="01" title={t('platforms.table')} />
            <table className="st-table">
              <thead>
                <tr>
                  <th scope="col">{t('platforms.platform')}</th>
                  <th scope="col" className="r">{t('platforms.unlocks')}</th>
                  <th scope="col" className="r">{t('platforms.started')}</th>
                  <th scope="col" className="r">{t('platforms.perfect')}</th>
                  <th scope="col" className="r">{t('platforms.avg')}</th>
                  <th scope="col" className="r">{t('platforms.hours')}</th>
                </tr>
              </thead>
              <tbody>
                {stats.byPlatform.map((p) => (
                  <tr key={p.platform}>
                    <th scope="row"><span className="st-plat"><img src={PLATFORM_META[p.platform].logo} alt="" />{PLATFORM_META[p.platform].label}</span></th>
                    <td className="num r">{n(p.unlocks)}</td>
                    <td className="num r">{n(p.gamesStarted)}</td>
                    <td className="num r">{n(p.gamesPerfect)}</td>
                    <td className="num r">{pct(p.avgCompletion)}</td>
                    <td className="num r">{n(p.playtimeHours)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section>
            <SectionHead number="02" title={t('platforms.playtime')} sub={t('platforms.playtimeSub')} />
            <BarList
              ariaLabel={t('platforms.playtime')}
              data={stats.topPlaytime.map((g) => ({ label: g.title, value: g.hours, hint: `${g.percent}%` }))}
              format={(v) => t('rhythm.hours', { count: n(v) })}
            />
          </section>
        </>
      )}
    </div>
  );
}
