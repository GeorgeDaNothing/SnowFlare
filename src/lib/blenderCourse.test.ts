import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { extrudedMesh, loadKickerDesign } from '../../server/mujoco/simulator.ts';
import { alignCourse } from './blenderCourse.ts';

test('Blender course matches every MuJoCo vertex and rejects stale profiles', async () => {
  const bytes = await readFile(new URL('../../models/SnowFlare.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  const { vertices } = extrudedMesh(loadKickerDesign().profile);
  assert.ok(alignCourse(scene, vertices));
  for (const name of ['Illustrative_trestles', 'Near_dye', 'Far_dye', 'takeoff_lip', 'knuckle']) {
    assert.ok(scene.getObjectByName(name), name);
  }
  vertices[0][2] += 0.1;
  assert.equal(alignCourse(scene, vertices), false);
});
