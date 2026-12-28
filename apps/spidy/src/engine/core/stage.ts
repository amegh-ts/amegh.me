/* renderer, camera and light */
import * as THREE from 'three';

export function makeStage(canvas: HTMLCanvasElement, mobile: boolean) {
  THREE.ColorManagement.enabled = false;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance'});
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.info.autoReset = false;
  /* asking the card for each program's log stalls the first frame by a few hundred milliseconds */
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  const scene = new THREE.Scene(),
    fog = new THREE.FogExp2(0x6fa3e8, 0.0046),
    camera = new THREE.PerspectiveCamera(40, 1, 0.3, 1500),
    soft = new THREE.HemisphereLight(0xd8e8ff, 0x354375, 1.8),
    key = new THREE.DirectionalLight(0xfff4df, 2.1);
  scene.fog = fog;
  scene.add(soft, key, key.target);
  /* his shadow falls on whatever he stands on */
  renderer.shadowMap.enabled = key.castShadow = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const {shadow} = key;
  shadow.mapSize.setScalar(mobile ? 768 : 1536);
  shadow.bias = -0.0012;
  shadow.normalBias = 0.035;
  Object.assign(shadow.camera, {left: -6, right: 6, bottom: -6, top: 6, near: 1, far: 46});
  shadow.camera.updateProjectionMatrix();
  return {renderer, scene, fog, camera, soft, key};
}
