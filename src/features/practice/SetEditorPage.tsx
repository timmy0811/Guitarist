import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Play, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ChordPicker } from '@/features/chords/ChordPicker';
import { newId } from '@/model/ids';
import type { ChordPracticeSet, ChordSetItem, NotePracticeSet, PracticeSet } from '@/model/types';
import { useActions, useStore } from '@/store';
import { selectChordMap } from '@/store/selectors';
import {
  Button,
  cx,
  EmptyState,
  IconButton,
  PageHeader,
  SegmentedControl,
  Select,
  TextInput,
} from '@/ui';
import { NoteSetPositions } from '@/features/notes/NoteSetPositions';
import { NOTE_TYPE_OPTIONS, ORDER_OPTIONS, sessionUrl } from './orderLabels';
import styles from './Practice.module.css';
import { PracticeSettingsPanel } from './PracticeSettingsPanel';

export function SetEditorPage() {
  const { setId = '' } = useParams();
  const set = useStore((s) => s.doc.practiceSets.find((x) => x.id === setId));
  if (!set) {
    return (
      <>
        <PageHeader title="Practice set" back="/practice" />
        <EmptyState message="This set no longer exists." />
      </>
    );
  }
  return <SetEditor set={set} />;
}

function SetEditor({ set }: { set: PracticeSet }) {
  const actions = useActions();
  const navigate = useNavigate();
  const update = (patch: Parameters<typeof actions.updateSet>[1]) =>
    actions.updateSet(set.id, patch);

  return (
    <>
      <PageHeader
        title={set.title || 'Untitled set'}
        back="/practice"
        actions={
          <Button
            variant="primary"
            icon={<Play size={16} strokeWidth={1.75} />}
            disabled={set.items.length === 0}
            onClick={() => navigate(sessionUrl(`set:${set.id}`))}
          >
            Start
          </Button>
        }
      />
      <div className={styles.editorLayout}>
        <div className={styles.card}>
          <div className={styles.group}>
            <TextInput
              className={styles.titleInput}
              label="Title"
              value={set.title}
              onChange={(e) => update({ title: e.target.value })}
            />
            <SegmentedControl
              label="Order"
              value={set.orderMode}
              onChange={(orderMode) => update({ orderMode })}
              options={ORDER_OPTIONS}
            />
            {set.kind === 'notes' ? (
              <Select
                label="Exercise"
                value={set.noteType}
                options={NOTE_TYPE_OPTIONS}
                onChange={(noteType) => update({ noteType })}
              />
            ) : null}
          </div>
        </div>
        {set.kind === 'chords' ? <ChordItems set={set} /> : <NoteItems set={set} />}
        <div className={styles.card}>
          <h2>Practice settings</h2>
          <PracticeSettingsPanel
            kind={set.kind}
            settings={set.settings}
            onChange={(patch) => update({ settings: { ...set.settings, ...patch } })}
          />
        </div>
        <div className={styles.footer}>
          <Button onClick={() => navigate('/practice')}>Back to Practice</Button>
        </div>
      </div>
    </>
  );
}

function NoteItems({ set }: { set: NotePracticeSet }) {
  return (
    <div className={styles.card}>
      <h2>Positions</h2>
      <NoteSetPositions set={set} />
    </div>
  );
}

function ChordItems({ set }: { set: ChordPracticeSet }) {
  const actions = useActions();
  const doc = useStore((s) => s.doc);
  const library = useStore((s) => s.library);
  const chordMap = useMemo(() => selectChordMap({ doc, library }), [doc, library]);
  const [picker, setPicker] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const setItems = (items: ChordSetItem[]) => actions.updateSet(set.id, { items });

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = set.items.findIndex((i) => i.id === active.id);
    const to = set.items.findIndex((i) => i.id === over.id);
    if (from >= 0 && to >= 0) setItems(arrayMove(set.items, from, to));
  };

  const titleOf = (id: string) => chordMap.get(id)?.title;

  return (
    <div className={styles.card}>
      <div className={styles.sectionHead}>
        <h2>Chords</h2>
        <Button icon={<Plus size={16} strokeWidth={1.75} />} onClick={() => setPicker(true)}>
          Add chords
        </Button>
      </div>
      {set.items.length === 0 ? (
        <EmptyState message="No chords in this set yet." />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          accessibility={{
            announcements: {
              onDragStart: ({ active }) => `Picked up ${describe(active.id)}.`,
              onDragOver: ({ active, over }) =>
                over ? `${describe(active.id)} moved to position ${position(over.id)}.` : '',
              onDragEnd: ({ active, over }) =>
                over ? `${describe(active.id)} dropped at position ${position(over.id)}.` : '',
              onDragCancel: ({ active }) => `Moving ${describe(active.id)} cancelled.`,
            },
          }}
        >
          <SortableContext
            items={set.items.map((i) => i.id)}
            strategy={verticalListSortingStrategy}
          >
            <ol className={styles.items} aria-label="Chords in this set">
              {set.items.map((item, index) => (
                <SortableItem
                  key={item.id}
                  id={item.id}
                  index={index}
                  title={titleOf(item.chordId)}
                  durationBars={item.durationBars}
                  onDuration={(durationBars) =>
                    setItems(
                      set.items.map((i) =>
                        i.id === item.id
                          ? durationBars === undefined
                            ? { id: i.id, chordId: i.chordId }
                            : { ...i, durationBars }
                          : i,
                      ),
                    )
                  }
                  onRemove={() => setItems(set.items.filter((i) => i.id !== item.id))}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}
      <ChordPicker
        open={picker}
        title="Add chords to the set"
        onlyMyChordsDefault
        onClose={() => setPicker(false)}
        onConfirm={(ids) => {
          setItems([...set.items, ...ids.map((chordId) => ({ id: newId(), chordId }))]);
          setPicker(false);
        }}
      />
    </div>
  );

  function describe(id: string | number) {
    const item = set.items.find((i) => i.id === id);
    return item ? (titleOf(item.chordId) ?? 'Unknown chord') : 'item';
  }
  function position(id: string | number) {
    return set.items.findIndex((i) => i.id === id) + 1;
  }
}

const BAR_OPTIONS = [
  { value: 'default', label: 'Default length' },
  ...[1, 2, 3, 4, 6, 8].map((n) => ({ value: String(n), label: n === 1 ? '1 bar' : `${n} bars` })),
];

function SortableItem({
  id,
  index,
  title,
  durationBars,
  onDuration,
  onRemove,
}: {
  id: string;
  index: number;
  title?: string;
  /** Bars on this chord (FR-PR-06); undefined = the set's "change every" setting. */
  durationBars?: number;
  onDuration: (bars: number | undefined) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  const name = title ?? 'Unknown chord';
  return (
    <li
      ref={setNodeRef}
      className={cx(styles.item, isDragging && styles.dragging)}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button
        type="button"
        className={styles.handle}
        aria-label={`Move ${name}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={18} strokeWidth={1.75} />
      </button>
      <span className={styles.itemPos}>{index + 1}</span>
      <span className={cx(styles.itemTitle, !title && styles.unknown)}>{name}</span>
      <Select
        label={`Bars for ${name}`}
        hideLabel
        className={styles.itemBars}
        value={durationBars === undefined ? 'default' : String(durationBars)}
        options={BAR_OPTIONS}
        onChange={(v) => onDuration(v === 'default' ? undefined : Number(v))}
      />
      <IconButton
        aria-label={`Remove ${name}`}
        size="sm"
        icon={<Trash2 size={16} strokeWidth={1.75} />}
        onClick={onRemove}
      />
    </li>
  );
}
