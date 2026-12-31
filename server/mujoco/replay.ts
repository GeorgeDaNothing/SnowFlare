/**
 * Snowboard Big Air Replay Generator (JavaScript/WASM)
 *
 * Ported from snowboard/src/snowboard/replay.py
 */

import { instrumentFlight } from './flight.js';
import type { RunReport } from '../../src/types/flight.js';
import fs from 'fs';
import path from 'path';
import {
  loadKickerDesign,
  profilePoint,
  extrudedMesh,
  createModelAndData,
  controlTakeoffPop,
  type SimulatorConfig,
} from './simulator.js';
import { getMujoco } from './mujoco-module.js';

export interface ReplayFrame {
  time: number;
  phase: string;
  body_control: { compression: number; forward_lean: number };
  position: [number, number, number];
  quaternion: [number, number, number, number]; // x, y, z, w (Three.js order)
  velocity: [number, number, number];
  angular_velocity: [number, number, number];
}

export interface ReplayMetadata {
  schema_version: number;
  duration: number;
  simulation_timestep: number;
  frame_stride: number;
  coordinate_system: string;
}

export interface ReplayConfigPoint {
  label: string;
  position: [number, number, number];
}

export interface ReplayData {
  report: RunReport;
  metadata: ReplayMetadata;
  config_points: ReplayConfigPoint[];
  profile_vertices: Array<[number, number, number]>;
  profile_faces: Array<[number, number, number]>;
  frames: ReplayFrame[];
}

export async function buildReplayData(config: SimulatorConfig, frameStride = 5): Promise<ReplayData> {
  if (frameStride <= 0) throw new Error('frame_stride must be positive');

  const design = config.design ?? loadKickerDesign(config.kickerConfigPath);
  const profile = design.profile;
  const { vertices, faces } = extrudedMesh(profile);
  const { model, data, free } = await createModelAndData(config);
  const mujoco = await getMujoco();

  const steps = Math.floor(config.duration / config.timestep);
  const frames: ReplayFrame[] = [];
  const takeoffX = profilePoint(profile, 'C').x;
  const { step: advance, report } = instrumentFlight(model, data, config, profile, mujoco);

  function phaseForFrame(time: number, x: number) {
    const { release, touchdown, courseExitSec } = report.flight;
    const neutral = { compression: 0, forward_lean: 0 };
    if (courseExitSec !== null && time >= courseExitSec) return { phase: 'off-course', bodyControl: neutral };
    if (!release || time < release.timeSec) {
      if (x < takeoffX - 0.25) return { phase: 'inrun', bodyControl: neutral };
      return { phase: 'takeoff', bodyControl: { compression: 0.18, forward_lean: 0.08 } };
    }
    if (!touchdown || time < touchdown.timeSec) {
      return { phase: 'airborne', bodyControl: { compression: 0.08, forward_lean: 0.04 } };
    }
    const secondsAfterLanding = time - touchdown.timeSec;
    if (secondsAfterLanding < 0.8) {
      const compression = Math.max(0.22, 0.62 * (1.0 - secondsAfterLanding / 0.8));
      return {
        phase: 'landing',
        bodyControl: {
          compression,
          forward_lean: 0.22 * (1.0 - secondsAfterLanding / 1.2),
        },
      };
    }
    return { phase: 'post-contact', bodyControl: { compression: 0.12, forward_lean: 0.06 } };
  }

  function appendFrame(): void {
    // MuJoCo freejoint qpos stores quaternion as w, x, y, z. Three.js uses x, y, z, w.
    frames.push({
      time: data.time,
      phase: 'inrun',
      body_control: { compression: 0, forward_lean: 0 },
      position: [data.qpos[0], data.qpos[1], data.qpos[2]],
      quaternion: [data.qpos[4], data.qpos[5], data.qpos[6], data.qpos[3]],
      velocity: [data.qvel[0], data.qvel[1], data.qvel[2]],
      angular_velocity: [data.qvel[3], data.qvel[4], data.qvel[5]],
    });
  }

  try {
    appendFrame();
    for (let step = 1; step <= steps; step++) {
      controlTakeoffPop(data, config.launch, profile, mujoco);
      advance();
      if (step % frameStride === 0 || step === steps) {
        appendFrame();
      }
    }

    // Final release is only known after the trailing edge clears the lip.
    for (const frame of frames) {
      const { phase, bodyControl } = phaseForFrame(frame.time, frame.position[0]);
      frame.phase = phase;
      frame.body_control = bodyControl;
    }
    return {
      report,
      metadata: {
        schema_version: 2,
        duration: config.duration,
        simulation_timestep: config.timestep,
        frame_stride: frameStride,
        coordinate_system: 'mujoco_xyz',
      },
      config_points: profile.points.map((point) => ({
        label: point.label,
        position: [point.x, 0.0, point.z] as [number, number, number],
      })),
      profile_vertices: vertices,
      profile_faces: faces,
      frames,
    };
  } finally {
    free();
  }
}

export async function writeReplayJson(
  outputPath: string,
  config: SimulatorConfig,
  frameStride = 5
): Promise<string> {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const replay = await buildReplayData(config, frameStride);
  fs.writeFileSync(outputPath, JSON.stringify(replay, null, 2), 'utf-8');
  return outputPath;
}
