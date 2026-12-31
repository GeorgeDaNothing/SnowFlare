import { Router } from 'express';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/auth';
import {
  makeSimulatorConfig,
  makeLaunchProfile,
  buildReplayData,
  type SimulatorConfig, loadKickerDesign,
} from '../mujoco/index.js';
import { createHash } from 'node:crypto';
import { riderSnapshot, boardSnapshot, numeric, parseSurvey } from '../../src/lib/profiles.js';
import type { BoardPreset, MoveAnalysisRequest } from '../../src/types/index.js';

const router = Router();

export function mapRequestToConfig(request: MoveAnalysisRequest & { board?: BoardPreset }): SimulatorConfig {
  if (request?.kicker?.type !== 'big-air') throw new Error('Select a Big Air course for this simulation.');
  if (!request.rider || !request.move) throw new Error('Rider and move are required.');
  const rider = riderSnapshot(request.rider);
  const board = boardSnapshot(request.board ?? {}, rider.stance);
  const survey = request.kicker.survey == null ? undefined : parseSurvey(request.kicker.survey);
  const template = loadKickerDesign();
  const profile = survey
    ? { ...template.profile, width: survey.widthM, points: survey.stations }
    : template.profile;
  const [first, next] = profile.points;
  const startPose = survey ? {
    x: first.x, z: first.z + 0.08,
    pitchDegrees: Math.atan2(first.z - next.z, next.x - first.x) * 180 / Math.PI,
  } : template.startPose;
  const revision = createHash('sha256').update(JSON.stringify({
    width: profile.width, points: profile.points, startPose,
  })).digest('hex');
  const rotation = numeric(request.move.rotationDegrees, 'Rotation', 0, 3600);
  const sign = (rider.stance === 'goofy' ? -1 : 1) * (request.move.direction === 'backside' ? -1 : 1);
  return makeSimulatorConfig({
    design: { profile, startPose },
    presets: {
      version: 1, rider, board,
      terrain: {
        id: survey ? 'imported-big-air' : 'snowflare-big-air-v1', revision,
        survey: survey && {
          source: survey.source, date: survey.date, units: survey.units,
          axes: survey.axes, version: survey.version, uncertaintyM: survey.uncertaintyM,
        },
      },
    },
    riderMass: rider.weightKg, boardMass: board.massKg,
    boardLength: board.lengthCm / 100, boardWidth: board.widthCm / 100,
    boardThickness: board.thicknessCm / 100,
    launch: makeLaunchProfile({
      speed: 2, angleDegrees: numeric(request.kicker.takeoffAngle, 'Pop angle', 10, 60),
      headingDegrees: 0, yawSpinRate: sign * rotation / 360,
    }),
  });
}

router.post('/run', authMiddleware, async (req: AuthenticatedRequest, res) => {
  let config: SimulatorConfig;
  try {
    config = mapRequestToConfig(req.body);
  } catch (error) {
    res.status(400).json({ success: false, message: error instanceof Error ? error.message : 'Invalid profile.' });
    return;
  }
  try {
    const replay = await buildReplayData(config, 12);

    res.json({
      success: true,
      replay,
    });
  } catch (err: any) {
    console.error('[simulation] MuJoCo replay failed:', err);
    res.status(500).json({
      success: false,
      message: err?.message || 'Physics simulation failed.',
    });
  }
});

export default router;
