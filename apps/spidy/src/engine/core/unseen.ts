/* whether something could be watched arriving */
import * as THREE from 'three';

/** from here on the haze and the buildings hide what arrives */
export const HAZED = 150;
/** and from here on there is nothing left of it: between the two it may only come in softly */
export const GONE = 330;
/** how something comes in softly where it can still be made out */
export interface Gentle {
  /** he rests, and nothing else is coming in */ ready(): boolean;
  /** called with what comes in, just before it does */ ease(fresh: THREE.Object3D[]): void;
}

const frustum = new THREE.Frustum(),
  matrix = new THREE.Matrix4(),
  wide = new THREE.PerspectiveCamera();

/** in the picture, or close enough to it that the next frames may show it */
export function seen(camera: THREE.PerspectiveCamera, sphere: THREE.Sphere) {
  wide.copy(camera, false);
  wide.fov = Math.min(150, camera.fov * 1.15);
  wide.updateProjectionMatrix();
  /* the city shifts its picture aside for the card */
  wide.projectionMatrix.elements[8] = camera.projectionMatrix.elements[8];
  wide.projectionMatrix.elements[9] = camera.projectionMatrix.elements[9];
  matrix.multiplyMatrices(wide.projectionMatrix, camera.matrixWorldInverse);
  return frustum.setFromProjectionMatrix(matrix).intersectsSphere(sphere);
}

/** the ball round `o`, in the world */
function round(o: THREE.Object3D, sphere: THREE.Sphere) {
  const mesh = o as THREE.Mesh;
  /* what rests while hidden has not been put in its place yet */
  o.updateWorldMatrix(true, false);
  if (!mesh.geometry) return sphere.set(sphere.center.setFromMatrixPosition(o.matrixWorld), 1);
  if ((o as THREE.InstancedMesh).isInstancedMesh) {
    const many = o as THREE.InstancedMesh;
    many.computeBoundingSphere();
    sphere.copy(many.boundingSphere!);
  } else {
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    sphere.copy(mesh.geometry.boundingSphere!);
  }
  return sphere.applyMatrix4(o.matrixWorld);
}

/** the part of the picture `objects` stand in, in shares of it from the top left. Null if none of it does */
export function partOf(camera: THREE.PerspectiveCamera, objects: THREE.Object3D[]) {
  const sphere = new THREE.Sphere(),
    way = camera.projectionMatrix.elements;
  let left = 1,
    right = 0,
    top = 1,
    bottom = 0;
  camera.updateMatrixWorld();
  for (const o of objects) {
    const {center, radius} = round(o, sphere);
    center.applyMatrix4(camera.matrixWorldInverse);
    const away = -center.z;
    if (away < -radius) continue;
    /* he stands in it, or all but */
    if (away < radius * 1.2) return {left: 0, right: 1, top: 0, bottom: 1};
    center.applyMatrix4(camera.projectionMatrix);
    const x = center.x / 2 + 0.5,
      y = 0.5 - center.y / 2,
      w = (radius * way[0]!) / away / 2,
      h = (radius * way[5]!) / away / 2;
    if (x + w < 0 || x - w > 1 || y + h < 0 || y - h > 1) continue;
    left = Math.min(left, x - w);
    right = Math.max(right, x + w);
    top = Math.min(top, y - h);
    bottom = Math.max(bottom, y + h);
  }
  return right > left
    ? {left: Math.max(0, left), right: Math.min(1, right), top: Math.max(0, top), bottom: Math.min(1, bottom)}
    : null;
}

/** none of `objects` is in the picture near enough to be made out, whether or not it is switched on. Nearer than
    `hidden` counts as that */
export function clearOfPicture(camera: THREE.PerspectiveCamera, objects: THREE.Object3D[], hidden = HAZED) {
  const sphere = new THREE.Sphere();
  return objects.every(o => {
    round(o, sphere);
    return camera.position.distanceTo(sphere.center) - sphere.radius > hidden || !seen(camera, sphere);
  });
}

/** every one of `objects` is out of sight: inside something hidden, or clear of the picture. What has a copy standing
    for it while hidden (`userData.far`) is as good as in view */
export function outOfSight(camera: THREE.PerspectiveCamera, objects: THREE.Object3D[], hidden = HAZED) {
  return objects.every(o => {
    for (let p = o.parent; p; p = p.parent) if (!p.visible && !p.userData.far) return true;
    return clearOfPicture(camera, [o], hidden);
  });
}
