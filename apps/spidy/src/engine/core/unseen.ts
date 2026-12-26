/* whether something could be watched arriving */
import * as THREE from 'three';

/** from here on the haze and the buildings hide what arrives */
export const HAZED = 150;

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

/** none of `objects` is in the picture near enough to be made out, whether or not it is switched on */
export function clearOfPicture(camera: THREE.PerspectiveCamera, objects: THREE.Object3D[]) {
  const sphere = new THREE.Sphere();
  return objects.every(o => {
    const mesh = o as THREE.Mesh;
    /* what rests while hidden has not been put in its place yet */
    o.updateWorldMatrix(true, false);
    if (!mesh.geometry) sphere.set(sphere.center.setFromMatrixPosition(o.matrixWorld), 1);
    else {
      if ((o as THREE.InstancedMesh).isInstancedMesh) {
        const many = o as THREE.InstancedMesh;
        many.computeBoundingSphere();
        sphere.copy(many.boundingSphere!);
      } else {
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
        sphere.copy(mesh.geometry.boundingSphere!);
      }
      sphere.applyMatrix4(o.matrixWorld);
    }
    return camera.position.distanceTo(sphere.center) - sphere.radius > HAZED || !seen(camera, sphere);
  });
}

/** every one of `objects` is out of sight: inside something hidden, or clear of the picture. What has a copy standing
    for it while hidden (`userData.far`) is as good as in view */
export function outOfSight(camera: THREE.PerspectiveCamera, objects: THREE.Object3D[]) {
  return objects.every(o => {
    for (let p = o.parent; p; p = p.parent) if (!p.visible && !p.userData.far) return true;
    return clearOfPicture(camera, [o]);
  });
}
