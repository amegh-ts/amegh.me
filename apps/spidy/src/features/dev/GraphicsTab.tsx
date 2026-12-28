import {useSyncExternalStore} from 'react';
import {reduced, useStore} from '@/app/store';
import {devPort} from '@/engine/core/devPort';
import {sample, setSample, watch} from '@/engine/look/sample';
import {changes, chooseGraphics, dress, holdGraphics} from './actions';
import {Btn, Row, Seg} from './parts';
import {panel, usePanel} from './state';

const CHOICES = ['auto', 'low', 'high'] as const;
const LEVELS = [0, 1, 2, 3, 4] as const;

export function GraphicsTab() {
  useSyncExternalStore(changes.subscribe, changes.get);
  const graphics = useStore(s => s.graphics),
    held = devPort()?.quality.held?.() ?? null,
    lit = useSyncExternalStore(watch, () => sample.on),
    {areas, markers, box} = usePanel();
  return (
    <>
      <Row label="Quality" find="graphics tier">
        <Seg cols={4}>
          {CHOICES.map(level => (
            <Btn
              key={level}
              kind="choice"
              id={`gfx-${level}`}
              on={held === null && graphics === level}
              do={() => void chooseGraphics(level)}
            >
              {level}
            </Btn>
          ))}
          <Btn
            kind="choice"
            id="gfx-cine"
            title="High, with depth shading and focus"
            on={held === 'cine'}
            do={() => void holdGraphics('cine')}
          >
            cine
          </Btn>
        </Seg>
      </Row>
      <Row label="Hold one level (0 full, 4 lightest)" find="graphics quality">
        <Seg cols={LEVELS.length}>
          {LEVELS.map(level => (
            <Btn key={level} kind="choice" id={`gfx-${level}`} on={held === level} do={() => void holdGraphics(level)}>
              level {level}
            </Btn>
          ))}
        </Seg>
      </Row>
      <Row label="Lighting" find="light shadows sun beams tower">
        <Seg cols={2}>
          {([false, true] as const).map(on => (
            <Btn
              key={String(on)}
              kind="choice"
              id={on ? 'sample-new' : 'sample-old'}
              on={lit === on}
              do={() => {
                setSample(on);
                devPort()?.step();
              }}
            >
              {on ? 'new' : 'old'}
            </Btn>
          ))}
        </Seg>
      </Row>
      <Row label="Motion" find="calm reduced">
        <div className="dv-acts">
          <Btn id="calm" kind="toggle" on={reduced} do={() => void dress({calm: reduced ? '0' : '1'})}>
            Less motion
          </Btn>
        </div>
      </Row>
      <Row label="Debug overlays">
        <div className="dv-acts">
          <Btn id="overlay-areas" kind="toggle" on={areas} do={() => panel.set({areas: !areas})}>
            Balloon keep-out areas
          </Btn>
          <Btn id="overlay-markers" kind="toggle" on={markers} do={() => panel.set({markers: !markers})}>
            Prop markers
          </Btn>
          <Btn id="overlay-box" kind="toggle" on={box} do={() => panel.set({box: !box})}>
            Hero box
          </Btn>
        </div>
      </Row>
    </>
  );
}
