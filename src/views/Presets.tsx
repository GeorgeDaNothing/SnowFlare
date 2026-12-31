import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { User, Layers, Mountain, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getPresets } from '@/lib/storage';
import { apiPresets } from '@/lib/api';
import { CourseFacts, ProfileEditor } from '@/components/ProfileEditor';
import type { PresetsCollection } from '@/types';

type Tab = 'personal' | 'board' | 'trails';

function getCreationTab(value: string | null): Tab | null {
  return value === 'personal' || value === 'board' || value === 'trails' ? value : null;
}

export function Presets() {
  const [searchParams] = useSearchParams();
  const initialCreationTab = getCreationTab(searchParams.get('create'));
  const [activeTab, setActiveTab] = useState<Tab>(initialCreationTab ?? 'personal');
  const [isCreating, setIsCreating] = useState(initialCreationTab !== null);
  const [editing, setEditing] = useState<PresetsCollection[Tab][number]>();
  const [presets, setPresets] = useState<PresetsCollection>({ personal: [], board: [], trails: [] });

  const reload = async () => {
    setPresets(await getPresets());
  };

  useEffect(() => {
    reload();
  }, []);

  useEffect(() => {
    const creationTab = getCreationTab(searchParams.get('create'));
    if (creationTab) {
      setEditing(undefined);
      setActiveTab(creationTab);
      setIsCreating(true);
    }
  }, [searchParams]);

  return (
    <div className="max-w-5xl mx-auto px-6 lg:px-12 py-8">
      <header className="mb-8">
        <span className="text-primary font-bold tracking-widest text-[10px] uppercase block mb-2">Configuration</span>
        <h1 className="text-4xl font-bold tracking-tight text-on-surface">Presets</h1>
        <p className="text-on-surface-variant text-sm mt-1">Manage your rider profiles, boards, and snow trails.</p>
      </header>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 bg-surface-container-low p-1 rounded-xl border border-outline-variant/10">
        {([
          { key: 'personal', label: 'Personal', icon: User },
          { key: 'board', label: 'Board', icon: Layers },
          { key: 'trails', label: 'Snow Trails', icon: Mountain },
        ] as const).map((t) => (
          <button key={t.key} onClick={() => { setEditing(undefined); setActiveTab(t.key); setIsCreating(false); }} className={cn('flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors', activeTab === t.key ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface')}>
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {/* Create Button */}
      {!isCreating && (
        <button onClick={() => setIsCreating(true)} className="mb-4 px-4 py-2.5 bg-primary text-on-primary font-bold text-sm rounded-lg flex items-center gap-2 hover:bg-primary/90 transition-colors">
          <Plus className="w-4 h-4" /> Add {activeTab === 'personal' ? 'Rider Profile' : activeTab === 'board' ? 'Board' : 'Snow Trail'}
        </button>
      )}

      {/* Create Forms */}
      <AnimatePresence>
        {isCreating && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden mb-6">
            <ProfileEditor key={editing?.id ?? activeTab} tab={activeTab} preset={editing}
              close={() => { setIsCreating(false); setEditing(undefined); void reload(); }} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lists */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {presets[activeTab].map(p => (
          <article key={p.id} className="bg-surface-container-low rounded-xl p-5 border border-outline-variant/10 space-y-3">
            <h3 className="font-bold">{p.name}</h3>
            <div className="text-sm text-on-surface-variant space-y-1">
              {'weightKg' in p && <>{p.heightCm} cm · {p.weightKg} kg · {p.stance} · {p.experienceLevel}</>}
              {'lengthCm' in p && <><p>{p.brand} {p.model} · {p.shape} · {p.flex}</p>
                <p>{p.lengthCm} × {p.widthCm ?? 28} cm · {p.massKg ?? 5} kg</p></>}
              {'kickerType' in p && <><p>{p.kickerType} · {p.snowCondition} · {p.difficulty}</p>
                {p.kickerType === 'big-air' ? <CourseFacts survey={p.survey} /> : <p>Reference only</p>}</>}
            </div>
            <div className="flex justify-between">
              <button className="text-primary font-bold text-xs" disabled={isCreating} onClick={() => {
                setEditing(p); setIsCreating(true); window.scrollTo(0, 0);
              }}>Edit</button>
              <button disabled={isCreating} aria-label={'Delete ' + p.name} onClick={async () => {
                await apiPresets.delete(p.id); await reload();
              }}><Trash2 className="w-4 h-4" /></button>
            </div>
          </article>
        ))}
      </div>

      {((activeTab === 'personal' && presets.personal.length === 0) ||
        (activeTab === 'board' && presets.board.length === 0) ||
        (activeTab === 'trails' && presets.trails.length === 0)) && !isCreating && (
        <div className="text-center py-12">
          <p className="text-sm text-on-surface-variant">No {activeTab} presets yet. Click "Add" to create one.</p>
        </div>
      )}
    </div>
  );
}
