import React, { useState } from 'react';
import { apiPresets } from '@/lib/api';
import { boardSnapshot, courseDimensions, numeric, parseSurvey, reference, riderSnapshot, type Survey } from '@/lib/profiles';
import type { PresetsCollection } from '@/types';

type Tab = keyof PresetsCollection;
type Preset = PresetsCollection[Tab][number];
type Field = [key: string, label: string, initial?: string | number | string[]];
const fields: Record<Tab, Field[]> = {
  personal: [
    ['weightKg', 'Rider mass (kg)', 70], ['heightCm', 'Height (cm)', 175],
    ['stance', 'Stance', ['regular','goofy']],
    ['experienceLevel', 'Experience', ['intermediate','beginner','advanced','expert','pro']],
    ['massUncertaintyKg', 'Mass uncertainty (± kg)'], ['uncertaintyCm', 'Length uncertainty (± cm)'],
    ['thighCm', 'Thigh (cm)'], ['shinCm', 'Shin (cm)'], ['torsoCm', 'Torso (cm)'],
  ],
  board: [
    ['brand', 'Brand', ''], ['model', 'Model', ''], ['lengthCm', 'Length (cm)', 155],
    ['widthCm', 'Width (cm)', 28], ['thicknessCm', 'Effective collision thickness (cm)', 4.5],
    ['massKg', 'Board with bindings (kg)', 5], ['bindingSpacingCm', 'Binding spacing (cm)', 60],
    ['bindingOffsetCm', 'Offset toward nose (cm)', 0], ['frontAngleDeg', 'Front binding (°)', 0],
    ['rearAngleDeg', 'Rear binding (°)', 0], ['shape', 'Shape', 'directional'],
    ['flex', 'Flex rating', 'medium'], ['flexNm2', 'Bending stiffness (N·m²)'], ['flexSource', 'Stiffness source', ''],
  ],
  trails: [
    ['kickerType', 'Terrain', ['big-air','slopestyle','halfpipe','rail','kicker']],
    ['difficulty', 'Difficulty', ['intermediate','beginner','advanced','expert']],
    ['snowCondition', 'Snow', ['packed','powder','icy','slush','corduroy']],
    ['takeoffAngle', 'Pop direction (°)', 25],
  ],
};

const hints = {
  personal: 'Blank segment lengths use estimated proportions. Clear a measurement to restore its estimate. Uncertainty is optional.',
  board: 'Mass and dimensions affect the rigid model. Bindings are shown in replay. Stiffness is recorded for future flex modeling and requires a source if entered.',
  trails: 'The simulator supports Big Air. Other terrain types can be stored for reference. Pop direction is independent of the terrain slope.',
};

export function CourseFacts({ survey }: { survey?: Survey }) {
  const { lipAngle, landingAngle, tableLength, verticalDrop } = courseDimensions(survey ?? reference);
  return <p className="text-xs leading-relaxed text-on-surface-variant">
    {survey?.source ?? 'SnowFlare · Synthetic v1'} · {lipAngle.toFixed(1)}° lip · {landingAngle.toFixed(1)}° landing · {tableLength.toFixed(2)} m table · {verticalDrop.toFixed(2)} m drop
  </p>;
}

export function ProfileEditor({ tab, preset, close }: { key?: React.Key; tab: Tab; preset?: Preset; close: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [survey, setSurvey] = useState<Survey | undefined>(preset && 'survey' in preset ? preset.survey : undefined);
  const [terrain, setTerrain] = useState(preset && 'kickerType' in preset ? preset.kickerType : 'big-air');
  const [invalidFile, setInvalidFile] = useState(false);
  const initial = new Map(Object.entries(preset ?? {}));

  async function importSurvey(file: File) {
    setBusy(true);
    setError('');
    try {
      if (file.size > 128 * 1024) throw new Error('Course files are limited to 128 KiB.');
      setSurvey(parseSurvey(JSON.parse(await file.text())));
      setInvalidFile(false);
    } catch (err) {
      setInvalidFile(true);
      setError(err instanceof Error ? err.message : 'Invalid survey.');
    } finally { setBusy(false); }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const name = String(form.get('name')).trim();
      if (!name) throw new Error('Enter a preset name.');
      const data = Object.fromEntries(fields[tab].map(([key, , defaultValue]) => {
        const value = String(form.get(key)).trim();
        return [key, typeof defaultValue === 'number' || defaultValue === undefined
          ? (value ? Number(value) : undefined) : value];
      }));
      if (tab === 'personal') riderSnapshot({ ...data, weightKg: Number(data.weightKg) });
      if (tab === 'board') boardSnapshot(data, 'regular');
      if (tab === 'trails') {
        numeric(data.takeoffAngle, 'Pop direction', 10, 60);
        if (terrain === 'big-air') {
          Object.assign(data, courseDimensions(survey ?? reference), { survey });
        } else {
          for (const key of ['landingAngle', 'tableLength', 'verticalDrop']) data[key] = Number(form.get(key));
        }
      }
      const type = tab === 'trails' ? 'trail' : tab;
      if (preset) await apiPresets.update(preset.id, { type, name, data });
      else await apiPresets.create({ type, name, data });
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally { setBusy(false); }
  }

  const style = 'block w-full mt-1 px-3 py-2 rounded-lg bg-surface-container text-sm text-on-surface border border-outline-variant/20';
  const extra: Field[] = tab === 'trails' && terrain !== 'big-air' ?
    [['landingAngle','Landing angle (°)',30],['tableLength','Table length (m)',8],['verticalDrop','Drop (m)',4]] : [];
  const template = { version: 1, units: 'm', axes: 'x-forward-z-up', source: '',
    date: '', uncertaintyM: null, ...reference };
  return <form onSubmit={save} className="rounded-xl border border-outline-variant/20 bg-surface-container-low p-5 space-y-4">
    <h2 className="font-bold">{preset ? 'Edit' : 'Create'} preset</h2>
    <p className="text-sm text-on-surface-variant">{hints[tab]}</p>
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs font-medium">
      <label>Name<input required name="name" className={style} defaultValue={preset?.name} maxLength={100} /></label>
      {[...fields[tab], ...extra].map(([key, label, value]) => <label key={key}>{label}
        {Array.isArray(value)
          ? <select className={style} name={key} defaultValue={initial.get(key) ?? value[0]}
              onChange={e => { if (key === 'kickerType') { setTerrain(e.target.value as typeof terrain); setInvalidFile(false); setError(''); } }}>
              {value.map(v => <option key={v}>{v}</option>)}
            </select>
          : <input className={style} name={key} type={typeof value === 'string' ? 'text' : 'number'} step="any"
              required={typeof value === 'number'} defaultValue={initial.get(key) ?? value} placeholder={value === undefined ? 'Optional' : ''}/>}
      </label>)}
    </div>
    {tab === 'trails' && terrain === 'big-air' && <div className="space-y-3">
      <CourseFacts survey={survey} />
      <a className="text-primary text-sm font-bold" download="big-air-template.json"
        href={'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(template, null, 2))}>Download JSON template</a>
      <p className="text-xs">Enter the survey source, date (YYYY-MM-DD) and uncertainty in metres. Replace the example coordinates and keep the named landmarks in order.</p>
      <label className="block text-sm">Import survey in metres
        <input className="block my-2 max-w-full" type="file" accept=".json" disabled={busy} onChange={e => {
          const file = e.target.files?.[0];
          if (file) void importSurvey(file);
          e.target.value = '';
        }} />
      </label>
      {(survey || invalidFile) && <button type="button" disabled={busy} className="text-sm text-primary" onClick={() => {
        setSurvey(undefined); setInvalidFile(false); setError('');
      }}>Restore synthetic course</button>}
    </div>}
    {error && <p role="alert" className="text-error text-sm">{error}</p>}
    <div className="flex gap-4 justify-end text-sm font-bold">
      <button type="button" disabled={busy} onClick={close}>Cancel</button>
      <button disabled={busy || invalidFile} className="bg-primary rounded-lg px-5 py-2 text-on-primary disabled:opacity-50">Save preset</button>
    </div>
  </form>;
}
