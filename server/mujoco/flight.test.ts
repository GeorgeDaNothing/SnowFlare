import assert from 'node:assert/strict';
import test from 'node:test';
import { flightRecorder } from './flight.js';
import { loadKickerDesign, makeLaunchProfile, makeSimulatorConfig } from './simulator.js';
import { buildReplayData } from './replay.js';
import { flightMetrics } from '../../src/lib/runReport.js';

const profile = loadKickerDesign().profile;
function setup() {
  const { record, summary } = flightRecorder(profile, 1.65);
  function sample(timeSec: number, x: number, z: number, contact = false, y = 0, bodyContact = false) {
    record({ timeSec, boardM: [x, y, z], centerOfMassM: [x, y, z + 1], speedMs: 12,
      boardContactX: contact ? x : null, bodyContact });
  }
  return { sample, summary };
}

test('rejects lip chatter and body contact and keeps the first touchdown and separation', () => {
  const { sample, summary } = setup();
  sample(0, 2, 8, true);
  sample(1, 2.8, 9);
  sample(2, 3, 8, true);
  sample(3, 3.2, 8);
  sample(4, 15, 11, false, 0, true);
  sample(5, 32, 4, true);
  sample(6, 33, 3, true);
  sample(7, 34, 3);
  sample(8, 35, 2, true);
  assert.equal(summary.release?.timeSec, 3);
  assert.equal(summary.firstBodyContactSec, 4);
  assert.equal(summary.touchdown?.timeSec, 5);
  assert.equal(summary.firstSeparationSec, 7);
  assert.equal(summary.airTimeSec, 2);
  assert.equal(summary.riseM, 3);
  assert.equal(summary.horizontalTravelM, 28.8);
  assert.equal(summary.section, 'landing face');
});

test('course exit prevents a later contact from being counted as touchdown', () => {
  const { sample, summary } = setup();
  sample(0, 3, 8, true);
  sample(1, 4, 9);
  sample(2, 9, 10, false, 6);
  sample(3, 30, 4, true);
  assert.equal(summary.status, 'off-course');
  assert.equal(summary.touchdown, null);
  assert.equal(summary.airTimeSec, null);
});

test('solver report is identical across frame strides and absent events stay unavailable', async () => {
  const config = makeSimulatorConfig({ launch: makeLaunchProfile({ speed: 2, angleDegrees: 25, yawSpinRate: 1 }) });
  const full = await buildReplayData(config, 12);
  const sparse = await buildReplayData(config, 101);
  assert.notEqual(full.frames.length, sparse.frames.length);
  assert.deepEqual(full.report, sparse.report);
  assert.deepEqual(flightMetrics(full.report).map(([, value]) => value),
    ['1.89 s', '2.35 m', '27.83 m', '18.68 m/s']);
  const short = await buildReplayData({ ...config, duration: 5 }, 12);
  assert.ok(short.report.flight.release);
  assert.equal(short.report.flight.status, 'timeout');
  assert.equal(short.report.flight.touchdown, null);
  assert.ok(flightMetrics(short.report).every(([, value]) => value === 'Unavailable'));
});
