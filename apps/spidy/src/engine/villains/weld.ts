/* parts that never move against each other, drawn as one: one mesh for the paint, one for the ink. Colour, light
   along the outline and ink width ride on the points, so it looks as it did in pieces */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {inkMat, NIGHT_RIM, toon} from '@/engine/lib/materials';

type Painted = THREE.MeshBasicMaterial | THREE.MeshToonMaterial;

const toons = new Map<string, THREE.MeshToonMaterial>();
/** toon paint that takes colour and rim light from each point */
function paint(side: THREE.Side, many = false) {
  /* copies get paint of their own: one material shared by both kinds would swap programs at every draw */
  const key = `${side} ${many}`;
  let m = toons.get(key);
  if (m) return m;
  m = toon(0xffffff, {vertexColors: true, side});
  m.onBeforeCompile = s => {
    s.uniforms.uRimUp = NIGHT_RIM;
    s.vertexShader =
      'attribute vec4 aRim;varying vec4 vRim;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRim=aRim;');
    s.fragmentShader =
      'varying vec4 vRim;uniform float uRimUp;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `{vec3 V=normalize(vViewPosition);float f=1.-clamp(abs(dot(normal,V)),0.,1.);
      float side=smoothstep(-.15,.35,normal.x+normal.y*.6);
      float r=smoothstep(.56,.64,f);
      outgoingLight=mix(outgoingLight,mix(vec3(1.,.24,.5),vRim.rgb,side),r*min(1.,vRim.a*(1.+uRimUp*1.3))*(.45+.55*side+uRimUp*.25));}
    #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'rim-by-point';
  toons.set(key, m);
  return m;
}

let line: THREE.ShaderMaterial | null = null;
/** the ink of inkMat, its width taken from each point */
function ink() {
  if (line) return line;
  const base = inkMat(1) as THREE.ShaderMaterial;
  return (line = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: base.uniforms,
    vertexShader: 'attribute float aW;\n' + base.vertexShader.replace('uW*uK', 'aW*uK'),
    fragmentShader: base.fragmentShader,
  }));
}

/** the same number or numbers on every point */
function fill(geo: THREE.BufferGeometry, name: string, values: number[]) {
  const n = geo.attributes.position.count,
    all = new Float32Array(n * values.length);
  for (let i = 0; i < n; i++) all.set(values, i * values.length);
  geo.setAttribute(name, new THREE.BufferAttribute(all, values.length));
}

/** a copy of one part, moved to where it sits and cut down to what every part can share */
export function part(mesh: THREE.Mesh, place: THREE.Matrix4) {
  const geo = mesh.geometry.clone().applyMatrix4(place),
    m = mesh.material as Painted | THREE.ShaderMaterial,
    isInk = m instanceof THREE.ShaderMaterial,
    map = !isInk && !!m.map;
  for (const name of Object.keys(geo.attributes))
    if (name !== 'position' && name !== 'normal' && !(map && name === 'uv')) geo.deleteAttribute(name);
  if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]);
  geo.clearGroups();
  if (isInk) fill(geo, 'aW', [m.uniforms.uW.value]);
  else {
    fill(geo, 'color', m.color.toArray());
    if (m instanceof THREE.MeshToonMaterial) {
      const rim = m.userData.rim;
      fill(geo, 'aRim', rim ? [...rim.uRimC.value.toArray(), rim.uRim.value] : [0, 0, 0, 0]);
    }
  }
  return geo;
}

/** merges every mesh under `piece`, leaving alone whatever is in `moves` (and all below it) */
export function weld(piece: THREE.Object3D, moves: THREE.Object3D[] = []) {
  const found = new Map<string, {sample: Painted | THREE.ShaderMaterial; geos: THREE.BufferGeometry[]}>(),
    gone: THREE.Object3D[] = [];
  const walk = (o: THREE.Object3D, above: THREE.Matrix4) => {
    for (const child of o.children) {
      if (moves.includes(child)) continue;
      child.updateMatrix();
      const place = above.clone().multiply(child.matrix),
        mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        const m = mesh.material as Painted | THREE.ShaderMaterial,
          map = 'map' in m ? (m.map as THREE.Texture | null)?.uuid : undefined,
          key = `${m.type} ${m.side} ${map}`;
        if (!found.has(key)) found.set(key, {sample: m, geos: []});
        found.get(key)!.geos.push(part(mesh, place));
      }
      walk(child, place);
      if (mesh.isMesh || child.type === 'Group') gone.push(child);
    }
  };
  walk(piece, new THREE.Matrix4());
  /* a group is kept while anything that moves still hangs from it */
  for (const o of gone) if ((o as THREE.Mesh).isMesh || !o.children.length) o.removeFromParent();
  for (const {sample, geos} of found.values()) {
    let material: THREE.Material;
    if (sample instanceof THREE.ShaderMaterial) material = ink();
    else if (sample instanceof THREE.MeshToonMaterial) material = paint(sample.side);
    else material = new THREE.MeshBasicMaterial({vertexColors: true, side: sample.side, map: sample.map ?? null});
    const whole = new THREE.Mesh(mergeGeometries(geos), material);
    if (sample instanceof THREE.ShaderMaterial) whole.name = 'ink';
    piece.add(whole);
    geos.forEach(g => g.dispose());
  }
  return piece;
}

/** `count` copies of a welded piece, one matrix each. Returns the meshes and the matrices they share */
export function copies(welded: THREE.Object3D, count: number) {
  const meshes = (welded.children as THREE.Mesh[]).map(({geometry, material, name}) => {
    const toonPaint = material instanceof THREE.MeshToonMaterial,
      m = new THREE.InstancedMesh(geometry, toonPaint ? paint(material.side, true) : material, count);
    m.name = name;
    m.frustumCulled = false;
    return m;
  });
  for (const m of meshes) m.instanceMatrix = meshes[0].instanceMatrix;
  return {meshes, matrices: meshes[0].instanceMatrix};
}
