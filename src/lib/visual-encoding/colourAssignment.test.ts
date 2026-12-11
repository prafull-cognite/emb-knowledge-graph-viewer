import { describe, expect, it } from 'vitest';

import type { ViewDefinition, ViewReference } from '@/lib/graphTypes';

import {
  buildColourAssignment,
  colourDistance,
  type ColourAssignment,
} from './colourAssignment';
import { BASE_PALETTE } from './palette';

function ref(space: string, externalId: string, version = 'v1'): ViewReference {
  return { space, externalId, version };
}

function view(
  externalId: string,
  opts: {
    space?: string;
    version?: string;
    name?: string;
    usedFor?: ViewDefinition['usedFor'];
    implements?: ViewReference[];
    properties?: ViewDefinition['properties'];
  } = {},
): ViewDefinition {
  return {
    space: opts.space ?? 'sp_process_topology',
    externalId,
    version: opts.version ?? 'v1',
    name: opts.name,
    usedFor: opts.usedFor ?? 'node',
    implements: opts.implements,
    properties: opts.properties ?? {},
  };
}

/** Functional Topology subset, mirroring live schema (spec 003 data-model.md). */
function functionalTopologyViews(): ViewDefinition[] {
  const coreEquipment = ref('cdf_cdm', 'CogniteEquipment');
  const coreDescribable = ref('cdf_cdm', 'CogniteDescribable');
  const coreAsset = ref('cdf_cdm', 'CogniteAsset');
  return [
    view('CogniteEquipment', { space: 'cdf_cdm' }),
    view('CogniteDescribable', { space: 'cdf_cdm' }),
    view('CogniteAsset', { space: 'cdf_cdm' }),
    view('Equipment', {
      implements: [coreEquipment],
      properties: {
        measuredBySensors: {
          type: { type: 'direct' },
          connectionType: 'multi_edge_connection',
          source: ref('sp_process_topology', 'Sensor'),
        },
        flowsToDownstream: {
          type: { type: 'direct' },
          connectionType: 'multi_edge_connection',
          source: ref('sp_process_topology', 'Equipment'),
        },
      },
    }),
    view('Sensor', {
      implements: [coreEquipment],
      properties: {
        measuresEquipment: {
          type: { type: 'direct' },
          connectionType: 'multi_edge_connection',
          source: ref('sp_process_topology', 'Equipment'),
        },
        feedsSignalTo: {
          type: { type: 'direct' },
          connectionType: 'multi_edge_connection',
          source: ref('sp_process_topology', 'Controller'),
        },
      },
    }),
    view('Controller', {
      implements: [coreDescribable],
      properties: {
        drivesActuator: {
          type: { type: 'direct' },
          connectionType: 'multi_edge_connection',
          source: ref('sp_process_topology', 'Actuator'),
        },
      },
    }),
    view('Actuator', { implements: [coreEquipment] }),
    view('SafetyFunction', {
      properties: {
        monitorsSensors: {
          type: { type: 'direct' },
          connectionType: 'multi_edge_connection',
          source: ref('sp_process_topology', 'Sensor'),
        },
        triggersActuators: {
          type: { type: 'direct' },
          connectionType: 'multi_edge_connection',
          source: ref('sp_process_topology', 'Actuator'),
        },
      },
    }),
    view('ProcessPlant', { implements: [coreAsset] }),
    view('ProcessUnit', { implements: [coreAsset] }),
    view('MeasuredBy', { usedFor: 'edge' }),
    view('FlowsTo', { usedFor: 'edge' }),
  ];
}

describe('buildColourAssignment', () => {
  it('assigns pairwise distinct colours to Functional Topology leaf types (hash-collision regression)', () => {
    // Arrange / Act
    const assignment = buildColourAssignment(functionalTopologyViews());
    // Assert
    const colours = ['Equipment', 'Sensor', 'Controller', 'Actuator'].map(
      (t) => assignment.colorForViewType(`${t}/v1`),
    );
    expect(new Set(colours).size).toBe(4);
    for (const c of colours) expect(BASE_PALETTE).toContain(c);
  });

  it('never assigns grey to a real view type', () => {
    const assignment = buildColourAssignment(functionalTopologyViews());
    for (const entry of assignment.entries.values()) {
      expect(entry.color.toUpperCase()).not.toBe('#4B5563');
      expect(entry.color.toUpperCase()).not.toBe('#94A3B8');
    }
  });

  it('excludes edge views and implemented parents from leaf types', () => {
    const assignment = buildColourAssignment(functionalTopologyViews());
    const ids = Array.from(assignment.entries.values()).map((e) => e.externalId);
    expect(ids).not.toContain('MeasuredBy');
    expect(ids).not.toContain('CogniteEquipment');
    expect(ids).toContain('Sensor');
  });

  it('does not family-group views that only share a generic core parent', () => {
    const assignment = buildColourAssignment(functionalTopologyViews());
    const sensor = entryFor(assignment, 'Sensor');
    const equipment = entryFor(assignment, 'Equipment');
    const actuator = entryFor(assignment, 'Actuator');
    // All three extend CogniteEquipment; they must NOT share a family.
    expect(sensor.familyKey).not.toBe(equipment.familyKey);
    expect(actuator.familyKey).not.toBe(equipment.familyKey);
  });

  it('keeps neighbour pairs above the neighbour contrast threshold', () => {
    const assignment = buildColourAssignment(functionalTopologyViews());
    const pairs: Array<[string, string]> = [
      ['Equipment', 'Sensor'],
      ['Sensor', 'Controller'],
      ['Controller', 'Actuator'],
      ['SafetyFunction', 'Sensor'],
      ['SafetyFunction', 'Actuator'],
    ];
    for (const [a, b] of pairs) {
      const d = colourDistance(
        entryFor(assignment, a).color,
        entryFor(assignment, b).color,
      );
      expect(d, `${a}-${b}`).toBeGreaterThanOrEqual(25);
    }
  });

  it('is stable across view version bumps (key = space + externalId)', () => {
    const v1 = buildColourAssignment(functionalTopologyViews());
    const v2Views = functionalTopologyViews().map((v) =>
      v.externalId === 'Sensor' ? { ...v, version: 'v2' } : v,
    );
    const v2 = buildColourAssignment(v2Views);
    expect(entryFor(v2, 'Sensor').color).toBe(entryFor(v1, 'Sensor').color);
    expect(v2.colorForViewType('Sensor/v2')).toBe(v1.colorForViewType('Sensor/v1'));
  });

  it('is deterministic across repeated builds', () => {
    const a = buildColourAssignment(functionalTopologyViews());
    const b = buildColourAssignment(functionalTopologyViews());
    expect(Array.from(a.entries.entries())).toEqual(Array.from(b.entries.entries()));
  });

  it('resolves node colours with primary first and secondary memberships', () => {
    const assignment = buildColourAssignment(functionalTopologyViews());
    const resolved = assignment.colorForNode(['Sensor/v1', 'Equipment/v1']);
    expect(resolved.primary).toBe(entryFor(assignment, 'Sensor').color);
    expect(resolved.secondary).toEqual([entryFor(assignment, 'Equipment').color]);
  });

  it('never reuses an identical colour when leaf types exceed the base palette', () => {
    const views: ViewDefinition[] = [];
    for (let i = 0; i < 14; i++) views.push(view(`Type${i}`));
    const assignment = buildColourAssignment(views);
    const colours = Array.from(assignment.entries.values()).map((e) => e.color);
    expect(new Set(colours).size).toBe(colours.length);
  });
});

function entryFor(assignment: ColourAssignment, externalId: string) {
  const entry = Array.from(assignment.entries.values()).find(
    (e) => e.externalId === externalId,
  );
  if (!entry) throw new Error(`no entry for ${externalId}`);
  return entry;
}
