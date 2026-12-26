import {Btn, Row, Section} from './parts';
import {panel, usePanel} from './state';

export function Overlays() {
  const {areas, markers, box} = usePanel();
  return (
    <Section title="Debug overlays">
      <Row>
        <Btn on={areas} do={() => panel.set({areas: !areas})}>
          Balloon keep-out areas
        </Btn>
        <Btn on={markers} do={() => panel.set({markers: !markers})}>
          Prop markers
        </Btn>
        <Btn on={box} do={() => panel.set({box: !box})}>
          Hero box
        </Btn>
      </Row>
    </Section>
  );
}
