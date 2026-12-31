import type { riderSnapshot, boardSnapshot, Survey } from '../lib/profiles';

export interface PresetSnapshot {
  version: 1;
  rider: ReturnType<typeof riderSnapshot>;
  board: ReturnType<typeof boardSnapshot>;
  terrain: {
    id: string;
    revision: string;
    survey?: Omit<Survey, 'stations' | 'widthM'>;
  };
}

export type Point3 = [number, number, number];

export interface FlightEvent {
  timeSec: number;
  boardM: Point3;
  centerOfMassM: Point3;
}

export interface FlightSummary {
  status: 'contact' | 'timeout' | 'off-course';
  release: FlightEvent | null;
  touchdown: FlightEvent | null;
  section: string | null;
  firstSeparationSec: number | null;
  firstBodyContactSec: number | null;
  courseExitSec: number | null;
  airTimeSec: number | null;
  riseM: number | null;
  horizontalTravelM: number | null;
  contactSpeedMs: number | null;
}

export interface RunReport {
  presets?: PresetSnapshot;
  version: 1;
  engine: 'MuJoCo';
  engineVersion: string;
  modelVersion: 'rigid-board-v1';
  course: { widthM: number; stations: readonly { label: string; x: number; z: number }[] };
  timestepSec: number;
  durationSec: number;
  inputs: {
    riderMassKg: number;
    boardMassKg: number;
    boardLengthM: number;
    boardWidthM: number;
    boardThicknessM: number;
    initialSpeedMs: number;
    popAngleDeg: number;
    headingDeg: number;
    yawInput: number;
  };
  flight: FlightSummary;
}
