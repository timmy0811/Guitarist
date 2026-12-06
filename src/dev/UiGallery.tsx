import { Music, Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
  Button,
  Chip,
  ConfirmDialog,
  Dialog,
  EmptyState,
  IconButton,
  NumberStepper,
  PageHeader,
  SegmentedControl,
  Select,
  Slider,
  TextInput,
  Toggle,
  Tooltip,
  useToast,
} from '@/ui';
import styles from './Gallery.module.css';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Primitives({ extra }: { extra?: ReactNode }) {
  const [bpm, setBpm] = useState(60);
  const [on, setOn] = useState(true);
  const [mode, setMode] = useState<'inOrder' | 'random' | 'shuffle'>('random');
  const [type, setType] = useState<'maj' | 'min'>('maj');
  const [vol, setVol] = useState(80);
  const [name, setName] = useState('');
  const [chips, setChips] = useState(['E', 'A', 'D']);
  const [dialog, setDialog] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const toast = useToast();
  const icon = { size: 16, strokeWidth: 1.75 };

  return (
    <>
      <PageHeader title="Page header" actions={<Button variant="primary">Primary action</Button>} />
      <Section title="Buttons">
        <div className={styles.row}>
          <Button variant="primary" icon={<Plus {...icon} />}>
            Add chord
          </Button>
          <Button>Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger" icon={<Trash2 {...icon} />}>
            Delete
          </Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className={styles.row}>
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
          <IconButton aria-label="Music" icon={<Music size={20} strokeWidth={1.75} />} />
          <IconButton aria-label="Delete" variant="secondary" icon={<Trash2 {...icon} />} />
          <Tooltip text="Tooltip text">
            <Button size="sm">Hover me</Button>
          </Tooltip>
        </div>
      </Section>
      <Section title="Inputs">
        <div className={styles.row}>
          <TextInput label="Title" value={name} onChange={(e) => setName(e.target.value)} />
          <TextInput label="URL" defaultValue="ftp://x" error="Enter an http or https address." />
          <Select
            label="Type"
            value={type}
            onChange={setType}
            options={[
              { value: 'maj', label: 'Major' },
              { value: 'min', label: 'Minor' },
            ]}
          />
        </div>
        <div className={styles.row}>
          <NumberStepper label="BPM" value={bpm} onChange={setBpm} min={30} max={240} bigStep={5} />
          <Slider label={`Volume ${vol} %`} value={vol} onChange={setVol} min={0} max={100} />
        </div>
        <Toggle label="Metronome" checked={on} onChange={setOn} />
        <SegmentedControl
          label="Order"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'inOrder', label: 'In order' },
            { value: 'random', label: 'Random' },
            { value: 'shuffle', label: 'Shuffle' },
          ]}
        />
        <div className={styles.row}>
          {chips.map((c) => (
            <Chip
              key={c}
              onRemove={() => setChips(chips.filter((x) => x !== c))}
              removeLabel={`Remove ${c}`}
            >
              {c}
            </Chip>
          ))}
          <Chip selected onClick={() => undefined}>
            Selected
          </Chip>
          <Chip selected={false} onClick={() => undefined}>
            Not selected
          </Chip>
        </div>
      </Section>
      <Section title="Overlays">
        <div className={styles.row}>
          <Button onClick={() => setDialog(true)}>Open dialog</Button>
          <Button onClick={() => setConfirm(true)}>Open confirm</Button>
          <Button
            onClick={() =>
              toast({
                message: 'Chord saved.',
                action: { label: 'Undo', onClick: () => undefined },
              })
            }
          >
            Show toast
          </Button>
        </div>
        <Dialog
          open={dialog}
          onClose={() => setDialog(false)}
          title="Dialog"
          footer={
            <>
              <Button onClick={() => setDialog(false)}>Cancel</Button>
              <Button variant="primary" onClick={() => setDialog(false)}>
                Save
              </Button>
            </>
          }
        >
          <TextInput label="Name" />
        </Dialog>
        <ConfirmDialog
          open={confirm}
          title="Reset all data?"
          confirmLabel="Reset"
          danger
          requireText="reset"
          onConfirm={() => setConfirm(false)}
          onCancel={() => setConfirm(false)}
        >
          <p>This deletes all chords, sets and songs on this device.</p>
        </ConfirmDialog>
      </Section>
      <Section title="Empty state">
        <EmptyState
          message="No chords yet."
          action={<Button variant="primary">Add chord</Button>}
        />
      </Section>
      {extra}
    </>
  );
}

/** Dev-only gallery of all primitives in both themes. */
export function UiGallery({ extra }: { extra?: (theme: 'light' | 'dark') => ReactNode }) {
  return (
    <div className={styles.page}>
      <div data-theme="light" className={styles.theme}>
        <Primitives extra={extra?.('light')} />
      </div>
      <div data-theme="dark" className={styles.theme}>
        <Primitives extra={extra?.('dark')} />
      </div>
    </div>
  );
}

export default UiGallery;
