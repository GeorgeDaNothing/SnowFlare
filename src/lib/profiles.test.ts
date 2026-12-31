import test from 'node:test';
import assert from 'node:assert/strict';
import { boardSnapshot, courseDimensions, parseSurvey, reference, riderSnapshot } from './profiles.ts';
import { mapRequestToConfig } from '../../server/routes/simulation.ts';
import type { MoveAnalysisRequest } from '../types/index';

const template = {
  version: 1, source: 'Synthetic test', date: '2026-01-02', units: 'm',
  axes: 'x-forward-z-up', uncertaintyM: 0.02, ...reference,
};

test('survey rejects missing provenance, wrong units, broken or nonfinite stations', () => {
  for (const change of [{ source: '' }, { date: '2026-02-30' }, { units: 'ft' }, { axes: 'y-up' },
    { uncertaintyM: -1 }, { uncertaintyM: undefined }, { widthM: Infinity }, { version: 2 }]) {
    assert.throws(() => parseSurvey({ ...template, ...change }));
  }
  for (const change of [{ x: -49 }, { x: -48 }, { label: 'tower_top' }, { label: 'bad"tag' }, { z: NaN }]) {
    const invalid = structuredClone(template);
    Object.assign(invalid.stations[1], change);
    assert.throws(() => parseSurvey(invalid));
  }
  const face = structuredClone(template);
  face.stations.find(p => p.label === 'cliff_bottom')!.x += 0.3;
  assert.throws(() => parseSurvey(face));
  assert.equal(courseDimensions(parseSurvey(template)).tableLength, 22);
});

test('measurements retain their source and blank fields revert to estimates', () => {
  const rider = { weightKg: 72, heightCm: 180, uncertaintyCm: 1 };
  assert.equal(riderSnapshot(rider).shin.source, 'estimated');
  assert.deepEqual(riderSnapshot({ ...rider, shinCm: 43 }).shin, { cm: 43, source: 'entered' });
  assert.throws(() => riderSnapshot({ ...rider, thighCm: -1 }));
  assert.throws(() => boardSnapshot({ bindingOffsetCm: 65 }, 'regular'));
  assert.throws(() => boardSnapshot({ flexNm2: 42 }, 'regular'));
});

test('stance swaps feet, mirrors binding angles and reverses yaw for the same direction', () => {
  const equipment = { frontAngleDeg: 10, rearAngleDeg: -5, bindingOffsetCm: 2 };
  const regular = boardSnapshot(equipment, 'regular');
  const goofy = boardSnapshot(equipment, 'goofy');
  assert.equal(regular.left.xM, goofy.right.xM);
  assert.equal(regular.left.angleDeg, -goofy.right.angleDeg);
  assert.equal(regular.right.angleDeg, -goofy.left.angleDeg);
  const request = {
    rider: { weightKg: 72, stance: 'regular' }, move: { rotationDegrees: 360, direction: 'frontside' },
    kicker: { type: 'big-air', takeoffAngle: 25 },
  } as MoveAnalysisRequest;
  const first = mapRequestToConfig(request);
  request.rider.stance = 'goofy';
  assert.equal(first.launch.yawSpinRate, -mapRequestToConfig(request).launch.yawSpinRate);
  request.move.direction = 'backside';
  assert.equal(first.launch.yawSpinRate, mapRequestToConfig(request).launch.yawSpinRate);
  assert.equal(first.presets?.rider.stance, 'regular');
});

test('course revision follows geometry and the imported design is detached from its source', () => {
  const survey = parseSurvey(template);
  const input = { rider: { weightKg: 72 }, move: { rotationDegrees: 360 },
    kicker: { survey, type: 'big-air', takeoffAngle: 25 } } as MoveAnalysisRequest;
  const initial = mapRequestToConfig(input);
  survey.stations.at(-1)!.x += 3;
  const updated = mapRequestToConfig(input);
  assert.notEqual(initial.presets?.terrain.revision, updated.presets?.terrain.revision);
  assert.equal(initial.design?.profile.points.at(-1)?.x, reference.stations.at(-1)?.x);
  input.kicker.takeoffAngle = 35;
  assert.equal(updated.presets?.terrain.revision, mapRequestToConfig(input).presets?.terrain.revision);
});
