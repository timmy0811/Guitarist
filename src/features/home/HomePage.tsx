import { ArrowRight, Music2, Play, RotateCcw, Timer } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import type { LearningStatus } from '@/model/types';
import { itemsFromKnownNotes } from '@/practice/items';
import { resolveSource } from '@/practice/source';
import { weakChords } from '@/practice/weak';
import { useActions, useStore } from '@/store';
import { selectChordMap } from '@/store/selectors';
import { Button, IconButton, cx } from '@/ui';
import { lastPracticeSource } from '@/features/practice/lastPractice';
import { NOTE_TYPE_LABEL, ORDER_LABEL, sessionUrl } from '@/features/practice/orderLabels';
import { TuningDialog } from '@/features/practice/TuningDialog';
import { PracticeCalendar } from '@/features/stats/PracticeCalendar';
import {
  RATING_LABEL,
  RATING_TONE,
  dayLabel,
  formatMinutes,
  practiceSummary,
  practiceTitle,
} from '@/features/stats/summary';
import { STATUSES, STATUS_LABEL } from '@/features/status/status';
import statusStyles from '@/features/status/Status.module.css';
import styles from './Home.module.css';

const playIcon = { size: 16, strokeWidth: 1.75, fill: 'currentColor' } as const;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const dateFmt = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const timeFmt = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });
const MAX_SETS = 4;
const RECENT = 6;

/** Landing page: today's practice, quick starts, the calendar, recent sessions and chord progress. */
export function HomePage() {
  const [tuning, setTuning] = useState(false);
  const now = useMemo(() => new Date(), []);
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <h1>Today</h1>
          <span className={styles.date}>{dateFmt.format(now)}</span>
        </div>
        <Button icon={<Music2 size={16} strokeWidth={1.75} />} onClick={() => setTuning(true)}>
          Tuning
        </Button>
      </header>
      <TuningDialog open={tuning} onClose={() => setTuning(false)} />
      <SummaryStrip now={now} />
      <div className={styles.columns}>
        <div className={styles.column}>
          <StartPanel />
          <RecentPanel now={now} />
        </div>
        <div className={styles.column}>
          <Panel title="Calendar" id="home-calendar" link={{ to: '/practice/log', label: 'Log' }}>
            <CalendarBody />
          </Panel>
          <ChordsPanel />
        </div>
      </div>
    </div>
  );
}

function Panel({
  title,
  id,
  link,
  children,
}: {
  title: string;
  id: string;
  link?: { to: string; label: string };
  children: ReactNode;
}) {
  return (
    <section className={styles.panel} aria-labelledby={id}>
      <div className={styles.panelHead}>
        <h2 id={id}>{title}</h2>
        {link ? (
          <Link to={link.to} className={styles.more}>
            {link.label}
            <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function SummaryStrip({ now }: { now: Date }) {
  const log = useStore((s) => s.doc.practiceLog);
  const oneMinute = useStore((s) => s.doc.oneMinuteResults);
  const goal = useStore((s) => s.doc.settings.dailyGoalMinutes);
  const s = useMemo(() => practiceSummary(log, oneMinute, now), [log, oneMinute, now]);
  const today = Math.round(s.todayMin);
  const reached = goal > 0 && today >= goal;

  return (
    <section className={styles.strip} aria-label="Practice summary" data-testid="home-summary">
      <div className={styles.figure}>
        <span className={styles.label}>Today</span>
        <span className={styles.value}>
          {today}
          <span className={styles.unit}>{goal > 0 ? ` / ${goal} min` : ' min'}</span>
        </span>
        {goal > 0 ? (
          <span
            className={styles.goalBar}
            role="progressbar"
            aria-label="Daily goal"
            aria-valuemin={0}
            aria-valuemax={goal}
            aria-valuenow={Math.min(goal, today)}
          >
            <span
              className={reached ? styles.goalDone : undefined}
              style={{ width: `${Math.min(100, (today / goal) * 100)}%` }}
            />
          </span>
        ) : (
          <span className={styles.sub}>No daily goal set</span>
        )}
      </div>
      <div className={styles.figure}>
        <span className={styles.label}>This week</span>
        <span className={styles.value}>
          {Math.round(s.weekMin)}
          <span className={styles.unit}> min</span>
        </span>
        <span className={styles.sub}>{plural(s.weekSessions, 'session')}</span>
      </div>
      <div className={styles.figure}>
        <span className={styles.label}>Last 4 weeks</span>
        <span className={styles.value}>
          {s.last28Days}
          <span className={styles.unit}> {s.last28Days === 1 ? 'day' : 'days'}</span>
        </span>
        <span className={styles.sub}>
          {s.streak >= 2 ? `${s.streak} days in a row` : 'with practice'}
        </span>
      </div>
      <div className={styles.figure}>
        <span className={styles.label}>In total</span>
        <span className={styles.value}>{formatTotal(s.totalMin)}</span>
        <span className={styles.sub}>{plural(s.totalSessions, 'session')}</span>
      </div>
    </section>
  );
}

function formatTotal(min: number): ReactNode {
  if (min < 60)
    return (
      <>
        {Math.round(min)}
        <span className={styles.unit}> min</span>
      </>
    );
  return (
    <>
      {(min / 60).toFixed(min < 600 ? 1 : 0)}
      <span className={styles.unit}> h</span>
    </>
  );
}

interface Routine {
  key: string;
  title: string;
  meta: ReactNode;
  to: string;
  disabled?: boolean;
}

function StartPanel() {
  const doc = useStore((s) => s.doc);
  const library = useStore((s) => s.library);
  const navigate = useNavigate();

  const { again, routines } = useMemo(() => {
    const map = selectChordMap({ doc, library });
    const lastSource = lastPracticeSource();
    const resolved = lastSource ? resolveSource(lastSource, doc, map) : null;
    const again =
      lastSource && resolved && resolved.items.length
        ? { to: sessionUrl(lastSource), title: resolved.title }
        : null;

    const list: Routine[] = [];
    const mine = doc.myChords.length;
    if (mine >= 2) {
      const weak = weakChords(doc, map).map((w) => map.get(w.chordId)!.title);
      list.push({
        key: 'weak',
        title: 'Weak chords',
        meta: weak.join(' · '),
        to: sessionUrl('weak-chords'),
      });
    }
    list.push({
      key: 'all-chords',
      title: 'All chords random',
      meta: mine ? `${plural(mine, 'chord')} from My Chords` : 'Add chords to My Chords first',
      to: sessionUrl('all-chords'),
      disabled: mine === 0,
    });
    const chordSets = doc.practiceSets.filter((s) => s.kind === 'chords' && s.items.length);
    for (const s of chordSets.slice(0, MAX_SETS))
      list.push({
        key: s.id,
        title: s.title,
        meta: `${plural(s.items.length, 'chord')} · ${ORDER_LABEL[s.orderMode]}`,
        to: sessionUrl(`set:${s.id}`),
      });
    const noteType = doc.settings.allNotesPractice.noteType;
    const notes = itemsFromKnownNotes(doc, noteType).length;
    if (notes)
      list.push({
        key: 'all-notes',
        title: 'All notes random',
        meta: `${plural(notes, 'item')} · ${NOTE_TYPE_LABEL[noteType]}`,
        to: sessionUrl('all-notes'),
      });
    return { again, routines: again ? list.filter((r) => r.to !== again.to) : list };
  }, [doc, library]);

  return (
    <Panel title="Practice" id="home-practice" link={{ to: '/practice', label: 'All routines' }}>
      {again ? (
        <div className={styles.again}>
          <div className={styles.againText}>
            <span className={styles.label}>Practice again</span>
            <span className={styles.againTitle}>{again.title}</span>
          </div>
          <Button
            variant="primary"
            icon={<RotateCcw size={16} strokeWidth={1.75} />}
            onClick={() => navigate(again.to)}
          >
            Start
          </Button>
        </div>
      ) : null}
      <ul className={styles.routines}>
        {routines.map((r) => (
          <li key={r.key} className={styles.routine}>
            <IconButton
              variant="play"
              aria-label={`Start ${r.title}`}
              icon={<Play {...playIcon} />}
              disabled={r.disabled}
              onClick={() => navigate(r.to)}
            />
            <div className={styles.routineText}>
              <span className={styles.routineTitle}>{r.title}</span>
              <span className={styles.routineMeta}>{r.meta}</span>
            </div>
          </li>
        ))}
        <li className={styles.routine}>
          <IconButton
            variant="play"
            aria-label="Open One-minute changes"
            icon={<Timer size={16} strokeWidth={1.75} />}
            onClick={() => navigate('/practice/one-minute')}
          />
          <div className={styles.routineText}>
            <span className={styles.routineTitle}>One-minute changes</span>
            <span className={styles.routineMeta}>
              {doc.oneMinuteResults.length
                ? plural(doc.oneMinuteResults.length, 'result')
                : 'Two chords, one minute'}
            </span>
          </div>
        </li>
      </ul>
    </Panel>
  );
}

function CalendarBody() {
  const any = useStore((s) => s.doc.practiceLog.length + s.doc.oneMinuteResults.length > 0);
  if (!any) return <p className={styles.empty}>No practice yet.</p>;
  return (
    <div className={styles.calendar}>
      <PracticeCalendar summary={false} />
    </div>
  );
}

function RecentPanel({ now }: { now: Date }) {
  const log = useStore((s) => s.doc.practiceLog);
  const sets = useStore((s) => s.doc.practiceSets);
  const recent = useMemo(
    () => [...log].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, RECENT),
    [log],
  );
  return (
    <Panel
      title="Recent sessions"
      id="home-recent"
      link={log.length ? { to: '/practice/log', label: 'Practice log' } : undefined}
    >
      {recent.length === 0 ? (
        <p className={styles.empty}>No sessions yet.</p>
      ) : (
        <ul className={styles.sessions} data-testid="recent-sessions">
          {recent.map((e) => (
            <li key={e.id} className={styles.session}>
              <span className={styles.when}>
                <span>{dayLabel(e.startedAt, now)}</span>
                <span className={styles.time}>{timeFmt.format(new Date(e.startedAt))}</span>
              </span>
              <span className={styles.sessionTitle}>{practiceTitle(e.setId, sets, e.title)}</span>
              <span className={styles.sessionMeta}>
                {formatMinutes(e.durationSec / 60)} · {e.bpm} BPM
              </span>
              <span className={styles.rating}>
                {e.rating ? (
                  <>
                    <span className={cx(statusStyles.dot, statusStyles[RATING_TONE[e.rating]])} />
                    {RATING_LABEL[e.rating]}
                  </>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ChordsPanel() {
  const myChords = useStore((s) => s.doc.myChords);
  const view = useStore((s) => s.doc.settings.myChordsView);
  const doc = useStore((s) => s.doc);
  const library = useStore((s) => s.library);
  const actions = useActions();
  const navigate = useNavigate();

  const counts = useMemo(() => {
    const c: Record<LearningStatus, number> = { learning: 0, comfortable: 0, mastered: 0 };
    for (const e of myChords) c[e.status]++;
    return c;
  }, [myChords]);
  const latest = useMemo(() => {
    const map = selectChordMap({ doc, library });
    return [...myChords]
      .filter((e) => map.has(e.chordId))
      .sort((a, b) => (b.learnedAt ?? '').localeCompare(a.learnedAt ?? ''))
      .slice(0, 8)
      .map((e) => ({ id: e.chordId, title: map.get(e.chordId)!.title }));
  }, [myChords, doc, library]);

  const showStatus = (status: LearningStatus) => {
    actions.updateSettings({ myChordsView: { ...view, statusFilter: [status] } });
    navigate('/chords');
  };
  const total = myChords.length;

  return (
    <Panel title="My Chords" id="home-chords" link={{ to: '/chords', label: 'All' }}>
      {total === 0 ? (
        <p className={styles.empty}>
          No chords yet. <Link to="/chords">Add chords</Link>
        </p>
      ) : (
        <>
          <div
            className={styles.statusBar}
            role="img"
            aria-label={STATUSES.map((s) => `${counts[s]} ${STATUS_LABEL[s].toLowerCase()}`).join(
              ', ',
            )}
          >
            {STATUSES.map((s) =>
              counts[s] ? (
                <span
                  key={s}
                  className={statusStyles[s]}
                  style={{ flexGrow: counts[s] }}
                  data-status={s}
                />
              ) : null,
            )}
          </div>
          <ul className={styles.statusList}>
            {STATUSES.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  className={styles.statusRow}
                  onClick={() => showStatus(s)}
                  title={`Show ${STATUS_LABEL[s].toLowerCase()} chords in My Chords`}
                >
                  <span className={cx(statusStyles.dot, statusStyles[s])} />
                  <span className={styles.statusName}>{STATUS_LABEL[s]}</span>
                  <span className="tabular">{counts[s]}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className={styles.latest}>
            <span className={styles.label}>Recently added</span>
            <div className={styles.latestList}>
              {latest.map((c) => (
                <Link
                  key={c.id}
                  to={`/chords/${encodeURIComponent(c.id)}`}
                  className={styles.chordLink}
                >
                  {c.title}
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </Panel>
  );
}
