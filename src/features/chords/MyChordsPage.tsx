import { Plus, Users } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import type { Chord, LearningStatus } from '@/model/types';
import { useActions, useStore } from '@/store';
import { buildChordGrid, compareChords, selectMyChords } from '@/store/selectors';
import { chordLongName } from '@/theory/chordName';
import { chordTypeInfo } from '@/theory/chordTypes';
import { formatPitchClass } from '@/theory/notes';
import { voicingToText } from '@/theory/voicing';
import { Button, Dialog, EmptyState, PageHeader, SegmentedControl, Toggle, cx } from '@/ui';
import { ChordDiagram } from './ChordDiagram';
import { STARTER_CHORD_IDS } from '@/data/library';
import { GroupsDialog } from '@/features/groups/GroupsDialog';
import { StatusBadge } from '@/features/status/StatusBadge';
import { StatusFilter } from '@/features/status/StatusFilter';
import { STATUSES, STATUS_LABEL, passesStatusFilter } from '@/features/status/status';
import { ChordPicker } from './ChordPicker';
import { defaultVoicing } from './chordUtils';
import styles from './MyChords.module.css';

export function MyChordsPage() {
  const doc = useStore((s) => s.doc);
  const library = useStore((s) => s.library);
  const view = doc.settings.myChordsView;
  const actions = useActions();
  const navigate = useNavigate();
  const [addOpen, setAddOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [groupsOpen, setGroupsOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [statusFor, setStatusFor] = useState<Chord | null>(null);

  // Group markers (P10.2): numbered by group order; hover/focus highlights other members.
  const groupsByChord = useMemo(() => {
    const m = new Map<string, Array<{ index: number; name: string }>>();
    doc.groups.forEach((g, index) => {
      for (const id of g.chordIds) m.set(id, [...(m.get(id) ?? []), { index, name: g.name }]);
    });
    return m;
  }, [doc.groups]);
  const related = useMemo(() => {
    if (!hovered) return new Set<string>();
    const ids = new Set<string>();
    for (const g of doc.groups)
      if (g.chordIds.includes(hovered)) g.chordIds.forEach((id) => ids.add(id));
    ids.delete(hovered);
    return ids;
  }, [hovered, doc.groups]);

  const allChords = useMemo(() => selectMyChords({ doc, library }), [doc, library]);
  const voicingFor = useMemo(
    () => new Map(doc.myChords.map((e) => [e.chordId, e.voicingId])),
    [doc.myChords],
  );
  const statusOf = useMemo(
    () => new Map(doc.myChords.map((e) => [e.chordId, e.status])),
    [doc.myChords],
  );
  const chords = useMemo(
    () => allChords.filter((c) => passesStatusFilter(view.statusFilter, statusOf.get(c.id))),
    [allChords, view.statusFilter, statusOf],
  );
  const inMyChords = useMemo(() => new Set(doc.myChords.map((e) => e.chordId)), [doc.myChords]);
  const learnedAt = useMemo(
    () => new Map(doc.myChords.map((e) => [e.chordId, e.learnedAt])),
    [doc.myChords],
  );
  // FR-MC-09: "14 chords · 3 mastered · 2 groups"
  const mastered = allChords.filter((c) => statusOf.get(c.id) === 'mastered').length;
  const summary = [
    `${allChords.length} ${allChords.length === 1 ? 'chord' : 'chords'}`,
    `${mastered} mastered`,
    ...(doc.groups.length
      ? [`${doc.groups.length} ${doc.groups.length === 1 ? 'group' : 'groups'}`]
      : []),
  ].join(' · ');

  const addButton = (
    <Button
      variant="primary"
      icon={<Plus size={16} strokeWidth={1.75} />}
      onClick={() => setAddOpen(true)}
    >
      Add chord
    </Button>
  );

  const renderTile = (c: Chord) => {
    const groups = groupsByChord.get(c.id);
    return (
      <ChordTile
        key={c.id}
        chord={c}
        voicingId={voicingFor.get(c.id)}
        status={statusOf.get(c.id)}
        onStatusMenu={() => setStatusFor(c)}
        related={related.has(c.id)}
        onHover={(on) => setHovered((h) => (on ? c.id : h === c.id ? null : h))}
        marks={
          groups ? (
            <span className={styles.groupMarks}>
              {groups.map((g) => (
                <span key={g.index} className={styles.groupMark} title={g.name}>
                  {g.name}
                </span>
              ))}
            </span>
          ) : null
        }
      />
    );
  };

  return (
    <>
      <PageHeader title="My Chords" actions={addButton} />
      {allChords.length === 0 ? (
        <EmptyState
          message="No chords yet. Start with the eight beginner chords (E, Em, A, Am, D, Dm, C, G) or pick your own."
          action={
            <span className={styles.emptyActions}>
              <Button onClick={() => actions.addToMyChords([...STARTER_CHORD_IDS])}>
                Add beginner chords
              </Button>
              <Button onClick={() => setAddOpen(true)}>Add chord</Button>
            </span>
          }
        />
      ) : (
        <>
          <p className={styles.summary} data-testid="my-chords-summary">
            {summary}
          </p>
          <div className={styles.toolbar}>
            <SegmentedControl
              label="View"
              hideLabel
              value={view.mode}
              onChange={(mode) => actions.updateMyChordsView({ mode })}
              options={[
                { value: 'grid', label: 'Grid' },
                { value: 'compact', label: 'Compact' },
                { value: 'date', label: 'By date' },
              ]}
            />
            {view.mode === 'date' ? null : (
              <Toggle
                label="Hide empty rows"
                checked={view.hideEmptyRows}
                onChange={(hideEmptyRows) => actions.updateMyChordsView({ hideEmptyRows })}
              />
            )}
            <Button
              icon={<Users size={16} strokeWidth={1.75} />}
              onClick={() => setGroupsOpen(true)}
            >
              Groups
            </Button>
            {view.mode === 'grid' ? (
              <Toggle
                label="Hide empty columns"
                checked={view.hideEmptyColumns}
                onChange={(hideEmptyColumns) => actions.updateMyChordsView({ hideEmptyColumns })}
              />
            ) : null}
            <StatusFilter
              value={view.statusFilter}
              onChange={(statusFilter) => actions.updateMyChordsView({ statusFilter })}
            />
          </div>
          {chords.length === 0 ? (
            <EmptyState
              message="No chords with this status."
              action={
                <Button onClick={() => actions.updateMyChordsView({ statusFilter: [] })}>
                  Show all
                </Button>
              }
            />
          ) : view.mode === 'grid' ? (
            <GridView
              chords={chords}
              hideEmptyRows={view.hideEmptyRows}
              hideEmptyColumns={view.hideEmptyColumns}
              renderTile={renderTile}
            />
          ) : view.mode === 'date' ? (
            <DateView chords={chords} learnedAt={learnedAt} renderTile={renderTile} />
          ) : (
            <CompactView
              chords={chords}
              hideEmptyRows={view.hideEmptyRows}
              renderTile={renderTile}
            />
          )}
        </>
      )}

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} title="Add chord">
        <div className={styles.choice}>
          <button
            type="button"
            className={styles.choiceButton}
            onClick={() => {
              setAddOpen(false);
              setPickerOpen(true);
            }}
          >
            <strong>From library</strong>
            <span>Pick one or more chords.</span>
          </button>
          <button
            type="button"
            className={styles.choiceButton}
            onClick={() => navigate('/editor/new')}
          >
            <strong>Create new</strong>
            <span>Draw your own chord diagram.</span>
          </button>
        </div>
      </Dialog>
      <Dialog
        open={statusFor !== null}
        onClose={() => setStatusFor(null)}
        title={statusFor ? `Status of ${statusFor.title}` : 'Status'}
      >
        <div className={styles.statusMenu}>
          {STATUSES.map((st: LearningStatus) => (
            <Button
              key={st}
              variant={statusFor && statusOf.get(statusFor.id) === st ? 'primary' : 'secondary'}
              aria-pressed={statusFor ? statusOf.get(statusFor.id) === st : false}
              onClick={() => {
                if (statusFor) actions.setMyChordStatus(statusFor.id, st);
                setStatusFor(null);
              }}
            >
              {STATUS_LABEL[st]}
            </Button>
          ))}
        </div>
      </Dialog>
      <GroupsDialog open={groupsOpen} onClose={() => setGroupsOpen(false)} />
      <ChordPicker
        open={pickerOpen}
        title="Add chords to My Chords"
        excludeIds={inMyChords}
        onClose={() => setPickerOpen(false)}
        onConfirm={(ids) => {
          actions.addToMyChords(ids);
          setPickerOpen(false);
        }}
      />
    </>
  );
}

export function ChordTile({
  chord,
  voicingId,
  marks,
  status,
  onStatusMenu,
  related,
  onHover,
}: {
  chord: Chord;
  voicingId?: string;
  marks?: ReactNode;
  status?: LearningStatus;
  /** Right-click or the context-menu key opens the status chooser. */
  onStatusMenu?: () => void;
  related?: boolean;
  onHover?: (hovering: boolean) => void;
}) {
  const v = defaultVoicing(chord, voicingId);
  return (
    <Link
      to={`/chords/${encodeURIComponent(chord.id)}`}
      className={cx(styles.tile, related && styles.related)}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      onFocus={() => onHover?.(true)}
      onBlur={() => onHover?.(false)}
      onContextMenu={
        onStatusMenu
          ? (e) => {
              e.preventDefault();
              onStatusMenu();
            }
          : undefined
      }
      aria-description={onStatusMenu ? 'Context menu: set learning status' : undefined}
    >
      <ChordDiagram
        decorative
        voicing={v}
        root={chord.root}
        tuning={chord.tuning}
        label={chordLongName(chord.root, chord.type)}
        size={92}
      />
      <span className={styles.tileTitle}>
        {chord.title}
        <span className="visually-hidden">: {voicingToText(v)}</span>
      </span>
      {status ? <StatusBadge status={status} /> : null}
      {marks}
    </Link>
  );
}

function GridView({
  chords,
  hideEmptyRows,
  hideEmptyColumns,
  renderTile,
}: {
  chords: Chord[];
  hideEmptyRows: boolean;
  hideEmptyColumns: boolean;
  renderTile: (c: Chord) => ReactNode;
}) {
  const grid = useMemo(
    () => buildChordGrid(chords, { hideEmptyRows, hideEmptyColumns }),
    [chords, hideEmptyRows, hideEmptyColumns],
  );
  return (
    <div className={styles.gridWrap}>
      <table className={styles.grid} aria-label="My Chords by root and type">
        <thead>
          <tr>
            <th className={styles.corner} scope="col">
              <span className="visually-hidden">Root</span>
            </th>
            {grid.columns.map((t) => (
              <th key={t} className={styles.colHead} scope="col">
                {chordTypeInfo(t).columnLabel}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.rows.map((row) => (
            <tr key={row.root}>
              <th className={styles.rowHead} scope="row">
                {formatPitchClass(row.root)}
              </th>
              {row.cells.map((cell, i) => (
                <td key={grid.columns[i]}>
                  <div className={styles.cell}>{cell.map(renderTile)}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const monthFmt = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });

/** FR-MC-08: newest learned first, grouped by month. */
function DateView({
  chords,
  learnedAt,
  renderTile,
}: {
  chords: Chord[];
  learnedAt: Map<string, string>;
  renderTile: (c: Chord) => ReactNode;
}) {
  const months = useMemo(() => {
    const sorted = [...chords].sort(
      (a, b) =>
        (learnedAt.get(b.id) ?? '').localeCompare(learnedAt.get(a.id) ?? '') || compareChords(a, b),
    );
    const out: Array<{ label: string; chords: Chord[] }> = [];
    for (const c of sorted) {
      const t = Date.parse(learnedAt.get(c.id) ?? '');
      const label = Number.isNaN(t) ? 'Unknown date' : monthFmt.format(new Date(t));
      const last = out[out.length - 1];
      if (last?.label === label) last.chords.push(c);
      else out.push({ label, chords: [c] });
    }
    return out;
  }, [chords, learnedAt]);
  return (
    <div className={styles.byDate}>
      {months.map((m) => (
        <section key={m.label} aria-label={m.label} className={styles.month}>
          <h2 className={styles.monthTitle}>{m.label}</h2>
          <div className={styles.compactChords}>{m.chords.map(renderTile)}</div>
        </section>
      ))}
    </div>
  );
}

function CompactView({
  chords,
  hideEmptyRows,
  renderTile,
}: {
  chords: Chord[];
  hideEmptyRows: boolean;
  renderTile: (c: Chord) => ReactNode;
}) {
  const grid = useMemo(
    () => buildChordGrid(chords, { hideEmptyRows, hideEmptyColumns: true }),
    [chords, hideEmptyRows],
  );
  return (
    <div className={styles.compact} role="list" aria-label="My Chords by root">
      {grid.rows.map((row) => (
        <div
          key={row.root}
          className={styles.compactRow}
          role="listitem"
          aria-label={formatPitchClass(row.root)}
        >
          <div className={styles.compactRoot} aria-hidden="true">
            {formatPitchClass(row.root)}
          </div>
          <div className={styles.compactChords}>
            {row.cells.flat().sort(compareChords).map(renderTile)}
          </div>
        </div>
      ))}
    </div>
  );
}
