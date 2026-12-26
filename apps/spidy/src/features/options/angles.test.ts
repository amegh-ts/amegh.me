import {describe, expect, it} from 'vitest';
import {makeLook, onScreen, shape} from './angles';

describe('tilt angles', () => {
  it('has a dead zone and a limit', () => {
    expect(shape(0.8)).toBe(0);
    expect(shape(15)).toBe(1);
    expect(shape(-40)).toBe(-1);
    expect(shape(8)).toBeCloseTo(0.5);
  });
  it('takes the first reading as the middle', () => {
    const look = makeLook();
    expect(look(50, 4, 0).map(Math.abs)).toEqual([0, 0]);
    expect(look(65, 4, 0)).toEqual([-0, 1]);
    expect(look(50, 19, 0)).toEqual([-1, 0]);
  });
  it('follows the screen on its side', () => {
    expect(onScreen(10, 30, 90)).toEqual([10, -30]);
    expect(onScreen(10, 30, 270)).toEqual([-10, 30]);
  });
  it('centres again when the screen turns', () => {
    const look = makeLook();
    look(50, 0, 0);
    expect(look(5, -50, 90).map(Math.abs)).toEqual([0, 0]);
  });
  it('does not lurch when the sensor turns over', () => {
    const look = makeLook();
    look(89, 88, 0);
    expect(look(91, -88, 0)[0]).toBeCloseTo(0);
  });
});
