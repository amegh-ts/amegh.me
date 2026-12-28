import {useSyncExternalStore} from 'react';
import {reduced, useStore} from '@/app/store';
import {devPort} from '@/engine/core/devPort';
import {changes, chooseGraphics, dress, holdGraphics} from './actions';
import {Btn, Row} from './parts';
import {panel, usePanel} from './state';

const CHOICES = ['auto', 'low', 'high'] as const;
const LEVELS = [0, 1, 2, 3, 4] as const;

export function GraphicsTab() {
  useSyncExternalStore(changes.subscribe, changes.get);
  const graphics = useStore(s => s.graphics),
    held = devPort()?.quality.held?.() ?? null,
    {areas, markers, box} = usePanel();
  return (
    <>
      <Row label="Quality" find="graphics tier" kind="big">
        {CHOICES.map(level => (
          <Btn
            key={level}
            id={`gfx-${level}`}
            on={held === null && graphics === level}
            do={() => void chooseGraphics(level)}
          >
            {level}
          </Btn>
        ))}
        <Btn
          id="gfx-cine"
          title="High, with depth shading and focus"
          on={held === 'cine'}
          do={() => void holdGraphics('cine')}
        >
          cine
        </Btn>
      </Row>
      <Row label="Hold one level (0 full, 4 lightest)" find="graphics quality" kind="small">
        {LEVELS.map(level => (
          <Btn key={level} id={`gfx-${level}`} on={held === level} do={() => void holdGraphics(level)}>
            level {level}
          </Btn>
        ))}
      </Row>
      <Row label="Motion" find="calm reduced">
        <Btn id="calm" on={reduced} do={() => void dress({calm: reduced ? '0' : '1'})}>
          Less motion: {reduced ? 'on' : 'off'}
        </Btn>
      </Row>
      <Row label="Debug overlays">
        <Btn id="overlay-areas" on={areas} do={() => panel.set({areas: !areas})}>
          Balloon keep-out areas
        </Btn>
        <Btn id="overlay-markers" on={markers} do={() => panel.set({markers: !markers})}>
          Prop markers
        </Btn>
        <Btn id="overlay-box" on={box} do={() => panel.set({box: !box})}>
          Hero box
        </Btn>
      </Row>
    </>
  );
}
