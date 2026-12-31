import { Mesh, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export async function loadCourse() {
  const url = new URL('../../models/SnowFlare.glb', import.meta.url);
  return (await new GLTFLoader().loadAsync(url.href)).scene;
}

// glTF uses Y up. The replay uses MuJoCo coordinates in metres, Z up.
// Blender splits vertices at hard normals and material boundaries.
export function alignCourse(course: Object3D, vertices: readonly number[][]) {
  course.rotation.x = Math.PI / 2;
  course.updateMatrixWorld(true);
  const surface = course.getObjectByName('Ride_surface');
  if (!surface || !vertices.length) return false;

  const expected = vertices.map(([x, y, z]) => new Vector3(x, y, z));
  const found = new Set<number>();
  const point = new Vector3();
  surface.traverse(child => {
    if (!(child instanceof Mesh)) return;
    const positions = child.geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(child.matrixWorld);
      found.add(expected.findIndex(v => v.distanceToSquared(point) < 1e-8));
    }
  });
  return !found.has(-1) && found.size === expected.length;
}
