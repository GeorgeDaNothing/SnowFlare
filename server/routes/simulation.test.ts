import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { reference } from '../../src/lib/profiles.js';
import { flightMetrics, isSimulation } from '../../src/lib/runReport.js';

test('API rejects invalid runs and preserves the solver report through SQLite and JSON', async t => {
  process.env.NODE_ENV = 'test';
  const { db } = await import('../db.js');
  assert.ok(db.memory);
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use('/auth', (await import('./auth.js')).default);
  app.use('/simulation', (await import('./simulation.js')).default);
  app.use('/presets', (await import('./presets.js')).default);
  app.use('/logs', (await import('./logs.js')).default);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => { server.close(); db.close(); });
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  let token = '';
  async function call(path: string, body?: unknown, status = 200, method = body ? 'POST' : 'GET') {
    const response = await fetch(url + path, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, status);
    return response.json();
  }
  const account = { email: 'test@example.invalid', password: randomUUID() };
  await call('/auth/register', { ...account, name: 'Test', securityQuestions: [{ question: 'test', answer: randomUUID() }] }, 201);
  token = (await call('/auth/login', account)).token;
  const request = { move: { rotationDegrees: 360 }, kicker: { type: 'big-air', takeoffAngle: 25 }, rider: { weightKg: 72 } };
  const failed = await call('/simulation/run', { ...request, rider: {} }, 400);
  assert.equal(failed.replay, undefined);
  assert.deepEqual((await call('/logs')).logs, []);
  const { replay } = await call('/simulation/run', request);
  assert.equal(replay.report.flight.status, 'contact');
  const fixture = JSON.parse(await readFile(new URL('../mujoco/fixtures/legacy-v1.json', import.meta.url), 'utf8'));
  const legacy = { analysis: {}, landed: true, replay: fixture.replay };
  await call('/logs', { date: '2026-01-01', moves: [{ kind: 'simulation', replay }, legacy] }, 201);
  const [saved, old] = (await call('/logs')).logs[0].moves;
  assert.ok(isSimulation(saved) && isSimulation(old));
  assert.deepEqual(old, legacy);
  assert.equal(saved.landed, undefined);
  assert.deepEqual(saved.replay.report, replay.report);
  assert.deepEqual(flightMetrics(JSON.parse(JSON.stringify(saved.replay.report))), flightMetrics(replay.report));

  await call('/simulation/run', { ...request, kicker: { type: 'rail' } }, 400);
  const survey = {
    ...reference, version: 1, axes: 'x-forward-z-up', units: 'm', source: 'Test fixture',
    date: '2026-01-01', uncertaintyM: 0, widthM: 12,
    stations: reference.stations.map(p => ({ ...p, z: p.z + 1 })),
  };
  const trail = { type: 'trail', name: 'Imported', data: { survey, kickerType: 'big-air', takeoffAngle: 25 } };
  await call('/presets', { ...trail, data: { ...trail.data, survey: { ...survey, units: 'ft' } } }, 400);
  const { id } = await call('/presets', trail, 201);
  const stored = (await call('/presets')).presets.trails[0];
  assert.equal(stored.tableLength, 22);
  const result = await call('/simulation/run', {
    ...request, kicker: { ...request.kicker, survey: stored.survey },
    board: { lengthCm: 158, widthCm: 26, massKg: 4, thicknessCm: 3 },
  });
  const run = result.replay;
  assert.equal(run.report.inputs.boardMassKg, 4);
  assert.equal(run.report.inputs.boardLengthM, 1.58);
  assert.equal(run.report.inputs.boardWidthM, 0.26);
  assert.equal(run.report.inputs.boardThicknessM, 0.03);
  assert.equal(run.frames[0].position[2], 31.08);
  assert.equal(run.profile_vertices[0][1], -6);
  assert.equal(run.report.course.widthM, 12);
  await call('/logs', { date: '2026-01-02', moves: [{ kind: 'simulation', replay: run }] }, 201);
  survey.widthM = 14;
  await call('/presets/' + id, trail, 200, 'PUT');
  assert.equal((await call('/presets')).presets.trails[0].survey.widthM, 14);
  assert.deepEqual((await call('/logs')).logs[0].moves[0].replay.report, run.report);
});
