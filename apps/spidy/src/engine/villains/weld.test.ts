import * as THREE from 'three';
import {describe, expect, it} from 'vitest';
import {toon} from '@/engine/lib/materials';
import {im} from '@/engine/lib/shapes';
import {weld} from './weld';

describe('weld', () => {
  it('draws the parts of a piece as one paint and one ink, and leaves what moves', () => {
    const piece = new THREE.Group(),
      finger = new THREE.Group(),
      hinge = new THREE.Group();
    piece.add(finger, hinge);
    finger.position.x = 2;
    im(new THREE.BoxGeometry(), toon(0xff0000, {rim: 0.5, rimColor: 0x00ff00}), 0, 0, 0, finger, 0.6);
    im(new THREE.BoxGeometry(), toon(0x0000ff), 0, 3, 0, piece, 1);
    weld(piece, [hinge]);
    const meshes = piece.children.filter(c => (c as THREE.Mesh).isMesh) as THREE.Mesh[];
    expect(meshes.map(m => m.name).sort()).toEqual(['', 'ink']);
    expect(piece.children).toContain(hinge);
    expect(piece.children).not.toContain(finger);
    const paint = meshes.find(m => !m.name)!.geometry,
      ink = meshes.find(m => m.name === 'ink')!.geometry;
    paint.computeBoundingBox();
    expect(paint.boundingBox!.max.toArray()).toEqual([2.5, 3.5, 0.5]);
    expect(paint.attributes.color.count).toBe(48);
    expect(new Set(paint.attributes.aRim.array)).toContain(0.5);
    expect([...new Set(ink.attributes.aW.array)].map(w => +w.toFixed(2)).sort()).toEqual([0.6, 1]);
  });
});
