/* a small thing that stands at one stop: its own frame (+x right, +z to the camera, origin at his feet), drawn only
   when he is near, and touchable only while he rests there */
import * as THREE from 'three';
import type {StopId} from '@/content/types';
import type {Engine} from '@/engine/core/engine';
import {rad} from '@/engine/lib/math';

export function atStop({scene, stops, trip}: Engine, id: StopId) {
  const index = stops.findIndex(s => s.id === id),
    {place} = stops[index],
    group = new THREE.Group();
  group.position.fromArray(place.position);
  group.rotation.y = rad(place.azimuth);
  group.userData.far = true;
  scene.add(group);
  return {
    group,
    here: () => trip.at === index,
    /** hides it when he is far; true while it is drawn */
    near: () => (group.visible = trip.at === index || trip.leg === index || trip.leg === index - 1),
    /** where `o` is in the world, `up` above its own middle; false unless he is at the stop */
    spot(o: THREE.Object3D, out: THREE.Vector3, up = 0) {
      o.getWorldPosition(out);
      out.y += up;
      return trip.at === index;
    },
  };
}
