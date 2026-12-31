import type { MjModel, MjData } from '@mujoco/mujoco';
import type { getMujoco } from './mujoco-module.js';
import type { FlightEvent, FlightSummary, Point3, RunReport } from '../../src/types/flight.js';
import type { KickerProfile, SimulatorConfig } from './simulator.js';

interface Sample extends FlightEvent {
  speedMs: number;
  boardContactX: number | null;
  bodyContact: boolean;
}

export function flightRecorder(profile: KickerProfile, length: number) {
  const station = (label: string) => profile.points.find(p => p.label === label)?.x;
  const lip = station(profile.aliases.C ?? 'takeoff_lip');
  if (lip === undefined) throw new Error('Missing takeoff lip');
  const sections = ['knuckle', 'landing_upper', 'landing_lower', 'landing_end'];
  const names = ['table', 'landing transition', 'landing face', 'exit transition', 'runout'];
  const summary: FlightSummary = {
    status: 'timeout', release: null, touchdown: null, section: null,
    firstSeparationSec: null, firstBodyContactSec: null, courseExitSec: null,
    airTimeSec: null, riseM: null, horizontalTravelM: null, contactSpeedMs: null,
  };
  let candidate: FlightEvent | null = null;
  let previousContact = false;
  let peak = -Infinity;

  function record({ timeSec, boardM, centerOfMassM, speedMs, boardContactX, bodyContact }: Sample) {
    const [x, y, z] = boardM;
    if (![...boardM, ...centerOfMassM, speedMs, timeSec].every(Number.isFinite)) {
      throw new Error('Non-finite simulation state');
    }
    if (bodyContact) summary.firstBodyContactSec ??= timeSec;
    if (Math.abs(y) > profile.width / 2 || x > profile.points.at(-1)!.x || x < profile.points[0].x) {
      summary.courseExitSec ??= timeSec;
      if (!summary.touchdown) summary.status = 'off-course';
    }
    const contact = boardContactX !== null;
    if (summary.touchdown) {
      if (!contact) summary.firstSeparationSec ??= timeSec;
      return;
    }
    if (summary.courseExitSec !== null) return;
    const event = { timeSec, boardM, centerOfMassM };
    // Reject brief gaps between probes until the trailing edge clears the lip.
    if (!summary.release) {
      if (contact) candidate = null;
      else if (previousContact && x >= lip - length / 2) {
        candidate = event;
        peak = z;
      }
      previousContact = contact;
      if (candidate && x > lip + length / 2) summary.release = candidate;
    }
    peak = Math.max(peak, z);
    const release = summary.release;
    if (!release || boardContactX === null) return;
    summary.status = 'contact';
    summary.touchdown = event;
    summary.section = sections.every(label => station(label) !== undefined)
      ? names[sections.filter(label => boardContactX >= station(label)!).length] : null;
    summary.airTimeSec = timeSec - release.timeSec;
    summary.riseM = peak - release.boardM[2];
    summary.horizontalTravelM = Math.hypot(x - release.boardM[0], y - release.boardM[1]);
    summary.contactSpeedMs = speedMs;
  }
  return { record, summary };
}

export function instrumentFlight(model: MjModel, data: MjData, config: SimulatorConfig, profile: KickerProfile, mujoco: Awaited<ReturnType<typeof getMujoco>>) {
  const recorder = flightRecorder(profile, config.boardLength);
  const bodyIds = model.geom_bodyid;
  const boardGeom = model.geom('snowboard');
  const board = bodyIds[boardGeom.id];
  boardGeom.delete();
  const point = (values: ArrayLike<number>): Point3 =>
    [values[3 * board], values[3 * board + 1], values[3 * board + 2]];
  // implicitfast evaluates contacts and world positions before integrating qpos.
  // Snapshot speed and time at that same instant, before mj_step updates qvel.
  function step() {
    const timeSec = data.time;
    const speedMs = Math.hypot(data.qvel[0], data.qvel[1], data.qvel[2]);
    mujoco.mj_step(model, data);
    let boardContactX: number | null = null;
    let bodyContact = false;
    if (data.ncon) {
      const contacts = data.contact;
      try {
        for (let i = 0; i < data.ncon; i++) {
          const c = contacts.get(i)!;
          try {
            const a = bodyIds[c.geom1], b = bodyIds[c.geom2];
            // All collidable static geoms in this model are terrain.
            if (a !== 0 && b !== 0) continue;
            if (a === board || b === board) boardContactX ??= c.pos[0];
            else bodyContact = true;
          } finally { c.delete(); }
        }
      } finally { contacts.delete(); }
    }
    recorder.record({ timeSec, speedMs, boardM: point(data.xpos),
      centerOfMassM: point(data.subtree_com), boardContactX, bodyContact });
  }
  const report: RunReport = {
    version: 1, engine: 'MuJoCo', engineVersion: mujoco.mj_versionString(),
    modelVersion: 'rigid-board-v1',
    presets: config.presets,
    course: { widthM: profile.width, stations: profile.points },
    timestepSec: config.timestep, durationSec: config.duration,
    inputs: {
      riderMassKg: config.riderMass, boardMassKg: config.boardMass,
      boardLengthM: config.boardLength, boardWidthM: config.boardWidth,
      boardThicknessM: config.boardThickness, initialSpeedMs: config.launch.speed,
      popAngleDeg: config.launch.angleDegrees, headingDeg: config.launch.headingDegrees,
      yawInput: config.launch.yawSpinRate,
    },
    flight: recorder.summary,
  };
  return { step, report };
}
