import fixture from '../../server/mujoco/config/big_air_kicker.json' with { type: 'json' };

export interface Survey {
  version: 1;
  units: 'm';
  axes: 'x-forward-z-up';
  source: string;
  date: string;
  uncertaintyM: number;
  widthM: number;
  stations: { label: string; x: number; z: number }[];
}

export const reference = { widthM: fixture.profile.width, stations: fixture.profile.points };

export function numeric(value: unknown, label: string, low: number, high: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < low || value > high) {
    throw new Error(`${label} must be between ${low} and ${high}.`);
  }
  return value;
}

function text(value: unknown, label: string) {
  if (typeof value !== 'string' || !value.trim() || value.length > 150) throw new Error(`Check ${label}.`);
  return value.trim();
}

const landmarks = ['tower_top', 'inrun_end', 'deck_start', 'takeoff_start', 'straight_start',
  'takeoff_lip', 'cliff_bottom', 'knuckle', 'landing_upper', 'landing_mid', 'landing_lower', 'landing_end', 'runout'];

export function parseSurvey(input: unknown): Survey {
  const raw = input as Survey;
  if (raw?.version !== 1 || raw.units !== 'm' || raw.axes !== 'x-forward-z-up') {
    throw new Error('Expected version 1 with units m and axes x-forward-z-up.');
  }
  const source = text(raw.source, 'survey source');
  const date = text(raw.date, 'survey date');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date) throw new Error('Invalid survey date.');
  const widthM = numeric(raw.widthM, 'Width (m)', 1, 100);
  const uncertaintyM = numeric(raw.uncertaintyM, 'Survey uncertainty (m)', 0, 100);
  if (!Array.isArray(raw.stations) || raw.stations.length > 512) throw new Error('Expected at most 512 stations.');
  const labels = new Set<string>();
  const stations = raw.stations.map(p => {
    const label = text(p?.label, 'station label');
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(label) || labels.has(label)) throw new Error('Invalid or repeated station label.');
    labels.add(label);
    return { label, x: numeric(p.x, 'X (m)', -1000, 1000), z: numeric(p.z, 'Z (m)', -1000, 1000) };
  });
  if (stations.filter(p => landmarks.includes(p.label)).map(p => p.label).join() !== landmarks.join()
      || stations[0]?.label !== 'tower_top' || stations.at(-1)?.label !== 'runout') {
    throw new Error('Keep all named landmarks in template order.');
  }
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1], b = stations[i];
    if (a.label === 'takeoff_lip' && b.label !== 'cliff_bottom') throw new Error('The lip must end at the vertical face.');
    if (b.label === 'cliff_bottom') {
      if (a.label !== 'takeoff_lip' || b.x !== a.x || b.z >= a.z) throw new Error('The lip face must be vertical and descending.');
    } else if (b.x - a.x < 0.01) throw new Error('Stations must advance at least 0.01 m along X.');
  }
  const at = (label: string) => stations.find(p => p.label === label)!;
  const descending = (start: string, end: string) => {
    const a = stations.indexOf(at(start)), b = stations.indexOf(at(end));
    return stations.slice(a + 1, b + 1).every((p, i) => p.z < stations[a + i].z);
  };
  if (!descending('tower_top', 'inrun_end') || !descending('landing_upper', 'landing_lower')) {
    throw new Error('The inrun and main landing face must descend.');
  }
  if (at('takeoff_lip').z <= at('straight_start').z || at('runout').z >= stations[0].z) {
    throw new Error('Check the approach, lip and landing slopes.');
  }
  return { version: 1, units: 'm', axes: 'x-forward-z-up', source, date, uncertaintyM, widthM, stations };
}

export function courseDimensions(course: typeof reference) {
  const at = (label: string) => course.stations.find(p => p.label === label)!;
  const angle = (a: string, b: string) =>
    Math.atan2(at(b).z - at(a).z, at(b).x - at(a).x) * 180 / Math.PI;
  return {
    lipAngle: angle('straight_start', 'takeoff_lip'),
    landingAngle: -angle('landing_upper', 'landing_lower'),
    tableLength: at('knuckle').x - at('takeoff_lip').x,
    verticalDrop: at('tower_top').z - at('runout').z,
  };
}

export interface RiderMeasurements {
  thighCm?: number;
  shinCm?: number;
  torsoCm?: number;
  uncertaintyCm?: number;
  massUncertaintyKg?: number;
}

export interface Equipment {
  widthCm?: number;
  thicknessCm?: number;
  massKg?: number;
  bindingSpacingCm?: number;
  bindingOffsetCm?: number;
  frontAngleDeg?: number;
  rearAngleDeg?: number;
  flexNm2?: number;
  flexSource?: string;
}

type Rider = RiderMeasurements & { weightKg: number; heightCm?: number; stance?: string };
type Board = Equipment & { lengthCm?: number; flex?: string; shape?: string };

export function riderSnapshot(rider: Rider) {
  const heightCm = numeric(rider.heightCm ?? 175, 'Height (cm)', 50, 250);
  const stance = rider.stance ?? 'regular';
  if (stance !== 'regular' && stance !== 'goofy') throw new Error('Invalid stance.');
  const segment = (value: number | undefined, fraction: number) => ({
    cm: numeric(value ?? heightCm * fraction, 'Segment length (cm)', 1, heightCm),
    source: value == null ? 'estimated' : 'entered',
  });
  return {
    heightCm, heightEstimated: rider.heightCm == null, stance,
    weightKg: numeric(rider.weightKg, 'Rider mass (kg)', 1, 300),
    uncertaintyCm: rider.uncertaintyCm == null ? null : numeric(rider.uncertaintyCm, 'Length uncertainty (cm)', 0, heightCm),
    massUncertaintyKg: rider.massUncertaintyKg == null ? null : numeric(rider.massUncertaintyKg, 'Mass uncertainty (kg)', 0, rider.weightKg),
    thigh: segment(rider.thighCm, 0.245), shin: segment(rider.shinCm, 0.246), torso: segment(rider.torsoCm, 0.30),
  };
}

export function boardSnapshot(board: Board, stance: string) {
  const lengthCm = numeric(board.lengthCm ?? 165, 'Board length (cm)', 100, 200);
  const spacing = numeric(board.bindingSpacingCm ?? 60, 'Binding spacing (cm)', 1, lengthCm);
  const offset = numeric(board.bindingOffsetCm ?? 0, 'Offset (cm)', -lengthCm / 2, lengthCm / 2);
  if (Math.abs(offset) + spacing / 2 >= lengthCm / 2) throw new Error('Both binding centers must be inside the board.');
  const sign = stance === 'goofy' ? -1 : 1;
  const front = { xM: (offset + spacing / 2) / 100, angleDeg: sign * numeric(board.frontAngleDeg ?? 0, 'Front angle', -90, 90) };
  const rear = { xM: (offset - spacing / 2) / 100, angleDeg: sign * numeric(board.rearAngleDeg ?? 0, 'Rear angle', -90, 90) };
  return {
    lengthCm, widthCm: numeric(board.widthCm ?? 28, 'Board width (cm)', 20, 40),
    thicknessCm: numeric(board.thicknessCm ?? 4.5, 'Effective thickness (cm)', 2, 8),
    massKg: numeric(board.massKg ?? 5, 'Board and binding mass (kg)', 0.1, 30),
    left: sign === 1 ? front : rear, right: sign === 1 ? rear : front,
    shape: board.shape ? text(board.shape, 'shape') : null,
    flex: board.flex ? text(board.flex, 'flex') : null,
    flexNm2: board.flexNm2 == null ? null : numeric(board.flexNm2, 'Bending stiffness (N m²)', 0.001, 1e7),
    flexSource: board.flexNm2 == null ? null : text(board.flexSource, 'stiffness source'),
  };
}
