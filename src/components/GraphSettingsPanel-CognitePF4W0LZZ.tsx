/**
 * Obsidian-style graph settings panel with Filters, Groups, Display, and Forces sections.
 */
import { ChevronDown, ChevronRight, Plus, Settings, Trash2, X } from 'lucide-react';
import { useState, type CSSProperties } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { useGraphSettingsContext } from '@/contexts/GraphSettingsContext';
import type { ColorGroup } from '@/lib/force-graph/types';

interface GraphSettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

type SliderStyle = CSSProperties & { '--slider-fill': string };

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  const fillStyle: SliderStyle = {
    '--slider-fill': `${((value - min) / (max - min)) * 100}%`,
  };
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <Label className="text-xs text-foreground/60">{label}</Label>
        <span className="text-xs font-semibold tabular-nums text-foreground">{value.toFixed(step < 1 ? 1 : 0)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="slider-thin w-full"
        style={fillStyle}
      />
    </div>
  );
}

function SectionHeader({
  title,
  open,
  onToggle,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full items-center gap-1.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-foreground/60 hover:text-foreground"
    >
      {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
      {title}
    </button>
  );
}

export function GraphSettingsPanel({ isOpen, onClose }: GraphSettingsPanelProps) {
  const { settings, updateSettings } = useGraphSettingsContext();
  const [openSections, setOpenSections] = useState({
    forces: true,
    display: false,
    filters: false,
    groups: false,
  });

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const addGroup = () => {
    const newGroup: ColorGroup = { query: '', color: '#2563EB' };
    updateSettings({ colorGroups: [...settings.colorGroups, newGroup] });
  };

  const updateGroup = (index: number, patch: Partial<ColorGroup>) => {
    const groups = settings.colorGroups.map((g, i) =>
      i === index ? { ...g, ...patch } : g,
    );
    updateSettings({ colorGroups: groups });
  };

  const removeGroup = (index: number) => {
    updateSettings({
      colorGroups: settings.colorGroups.filter((_, i) => i !== index),
    });
  };

  return (
    <div
      aria-hidden={!isOpen}
      className={`absolute right-3 top-3 z-40 flex h-[calc(100%-1.5rem)] w-[360px] flex-col overflow-hidden rounded-xl border bg-card-background shadow-lg transition-all duration-300 ${
        isOpen
          ? 'translate-x-0 opacity-100'
          : 'pointer-events-none translate-x-[calc(100%+1rem)] opacity-0'
      }`}
    >
      <div className="flex shrink-0 items-center justify-between border-b px-3 py-2.5">
        <div className="flex items-center gap-1.5">
          <Settings className="h-3.5 w-3.5 text-foreground/60" />
          <h2 className="text-xs font-semibold uppercase tracking-widest text-foreground/60">
            Graph Settings
          </h2>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={onClose}
          aria-label="Close graph settings"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-1 p-3">          {/* Forces */}
          <SectionHeader
            title="Forces"
            open={openSections.forces}
            onToggle={() => toggleSection('forces')}
          />
          {openSections.forces && (
            <div className="space-y-3 pb-2 pl-1">
              <SliderRow
                label="Center force"
                value={settings.centerStrength}
                min={0}
                max={2}
                step={0.1}
                onChange={(v) => updateSettings({ centerStrength: v })}
              />
              <SliderRow
                label="Repel force"
                value={settings.repelStrength}
                min={0}
                max={20}
                step={1}
                onChange={(v) => updateSettings({ repelStrength: v })}
              />
              <SliderRow
                label="Link force"
                value={settings.linkStrength}
                min={0}
                max={2}
                step={0.1}
                onChange={(v) => updateSettings({ linkStrength: v })}
              />
              <SliderRow
                label="Link distance"
                value={settings.linkDistance}
                min={20}
                max={500}
                step={10}
                onChange={(v) => updateSettings({ linkDistance: v })}
              />
              <SliderRow
                label="Link curve"
                value={settings.edgeCurveStrength}
                min={0}
                max={1}
                step={0.05}
                onChange={(v) => updateSettings({ edgeCurveStrength: v })}
              />
              <p className="text-[10px] text-foreground/60">
                0 = straight (Obsidian). Higher fans links apart at hubs.
              </p>
              <SliderRow
                label="Type cluster"
                value={settings.typeClusterStrength}
                min={0}
                max={0.5}
                step={0.02}
                onChange={(v) => updateSettings({ typeClusterStrength: v })}
              />
              <p className="text-[10px] text-foreground/60">
                Type cluster groups same view-type nodes into loose bundles (synapse nuclei).
              </p>
              <div className="flex gap-1 pt-1">
                {(
                  [
                    { label: 'Tight', linkDistance: 160, repelStrength: 6, centerStrength: 0.75 },
                    { label: 'Normal', linkDistance: 280, repelStrength: 12, centerStrength: 0.5 },
                    { label: 'Loose', linkDistance: 400, repelStrength: 18, centerStrength: 0.3 },
                  ] as const
                ).map((preset) => (
                  <Button
                    key={preset.label}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 flex-1 text-[10px]"
                    onClick={() =>
                      updateSettings({
                        linkDistance: preset.linkDistance,
                        repelStrength: preset.repelStrength,
                        centerStrength: preset.centerStrength,
                      })
                    }
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
              <p className="text-[10px] text-foreground/60">
                Spacing presets adjust link distance, repel, and center together.
              </p>
            </div>
          )}

          <Separator />

          {/* Display */}
          <SectionHeader
            title="Display"
            open={openSections.display}
            onToggle={() => toggleSection('display')}
          />
          {openSections.display && (
            <div className="space-y-3 pb-2 pl-1">
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={settings.showArrows}
                  onChange={(e) => updateSettings({ showArrows: e.target.checked })}
                  className="accent-primary-background"
                />
                Show arrows
              </label>
              <SliderRow
                label="Text fade threshold"
                value={settings.textFadeThreshold}
                min={0}
                max={1}
                step={0.1}
                onChange={(v) => updateSettings({ textFadeThreshold: v })}
              />
              <SliderRow
                label="Node size"
                value={settings.nodeSizeMultiplier}
                min={0.5}
                max={3}
                step={0.1}
                onChange={(v) => updateSettings({ nodeSizeMultiplier: v })}
              />
              <SliderRow
                label="Link thickness"
                value={settings.linkThicknessMultiplier}
                min={0.5}
                max={3}
                step={0.1}
                onChange={(v) => updateSettings({ linkThicknessMultiplier: v })}
              />
            </div>
          )}

          <Separator />

          {/* Filters */}
          <SectionHeader
            title="Filters"
            open={openSections.filters}
            onToggle={() => toggleSection('filters')}
          />
          {openSections.filters && (
            <div className="space-y-3 pb-2 pl-1">
              <div className="space-y-1">
                <Label className="text-xs text-foreground/60">Search</Label>
                <Input
                  value={settings.search}
                  onChange={(e) => updateSettings({ search: e.target.value })}
                  placeholder="Filter nodes..."
                  className="h-7 text-xs"
                />
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={settings.showOrphans}
                  onChange={(e) => updateSettings({ showOrphans: e.target.checked })}
                  className="accent-primary-background"
                />
                Show orphans
              </label>
              <SliderRow
                label="Local depth"
                value={settings.localDepth ?? 0}
                min={0}
                max={5}
                step={1}
                onChange={(v) =>
                  updateSettings({ localDepth: v === 0 ? null : v })
                }
              />
              {settings.localDepth === null && (
                <p className="text-[10px] text-foreground/60">
                  Depth 0 = show all nodes
                </p>
              )}
            </div>
          )}

          <Separator />

          {/* Groups */}
          <SectionHeader
            title="Groups"
            open={openSections.groups}
            onToggle={() => toggleSection('groups')}
          />
          {openSections.groups && (
            <div className="space-y-2 pb-2 pl-1">
              {settings.colorGroups.map((group, index) => (
                <div key={index} className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={group.color}
                    onChange={(e) => updateGroup(index, { color: e.target.value })}
                    className="h-6 w-6 cursor-pointer rounded border-0 p-0"
                  />
                  <Input
                    value={group.query}
                    onChange={(e) => updateGroup(index, { query: e.target.value })}
                    placeholder="Query..."
                    className="h-7 flex-1 text-xs"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 shrink-0"
                    onClick={() => removeGroup(index)}
                  >
                    <Trash2 className="h-3 w-3 text-destructive" />
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                className="h-7 w-full text-xs"
                onClick={addGroup}
              >
                <Plus className="mr-1 h-3 w-3" />
                New group
              </Button>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
