/**
 * Integration test — runs the actual MuJoCo WASM simulation.
 */

import {
  loadKickerDesign, profilePoint, segmentAngle,
  makeSimulatorConfig,
  makeLaunchProfile,
  simulateHeadless,
  writeModelXml,
} from './simulator.js';
import { writeFile } from 'node:fs/promises';
import { buildReplayData } from './replay.js';
import { writeBrowserViewerHtml } from './browser-viewer.js';
import assert from 'node:assert/strict';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  console.log('=== Integration Test: MuJoCo WASM ===');

  const config = makeSimulatorConfig({
    launch: makeLaunchProfile({ speed: 2, angleDegrees: 25, yawSpinRate: 1 }),
    duration: 8.0,
  });

  console.log('Running headless simulation...');
  const result = await simulateHeadless(config);
  console.log('Simulation result:', result);

  const { profile } = loadKickerDesign(config.kickerConfigPath);
  for (const [span, angle] of Object.entries({ inrun: -40, takeoff: 25, landing: -30 })) {
    assert.ok(Math.abs(segmentAngle(profile, span) - angle) < 0.001, span);
  }
  assert.ok(result.reachedC && result.landingTime !== null && result.landingX !== null);
  assert.ok(result.landingX >= profilePoint(profile, 'landing_upper').x);
  assert.ok(result.landingX <= profilePoint(profile, 'landing_lower').x);
  const refined = await simulateHeadless({ ...config, timestep: config.timestep / 2 });
  assert.ok(refined.landingX !== null && Math.abs(refined.landingX - result.landingX) < 0.5);
  const short = await simulateHeadless({ ...config, duration: 1 });
  assert.equal(short.landingTime, null);
  assert.equal(short.landingX, null);

  const outDir = path.resolve(__dirname, 'output');

  console.log('Writing model XML...');
  const xmlPath = path.join(outDir, 'model.xml');
  writeModelXml(xmlPath, config);
  console.log('  ->', xmlPath);

  console.log('Building replay data...');
  const replay = await buildReplayData(config, 12);
  const touchdown = replay.frames.find(f => f.phase === 'landing');
  assert.ok(touchdown && Math.abs(touchdown.time - result.landingTime) <= 12 * config.timestep);
  assert.ok(replay.frames.some(f => f.phase === 'airborne'));
  assert.ok(replay.frames.every(f => f.position.every(Number.isFinite)));
  console.log('  Frames:', replay.frames.length);
  console.log('  Duration:', replay.metadata.duration);

  console.log('Writing replay JSON...');
  const replayPath = path.join(outDir, 'replay.json');
  assert.equal(replay.report.flight.touchdown?.timeSec, result.landingTime);
  assert.equal(replay.report.flight.touchdown?.boardM[0], result.landingX);
  await writeFile(replayPath, JSON.stringify(replay, null, 2));
  console.log('  ->', replayPath);

  console.log('Writing browser viewer...');
  const viewerPath = path.join(outDir, 'viewer.html');
  writeBrowserViewerHtml(viewerPath, 'replay.json');
  console.log('  ->', viewerPath);

  console.log('Integration test passed!');
}

main().catch((err) => {
  console.error('Integration test failed:', err);
  process.exit(1);
});
