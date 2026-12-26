import first from '@/assets/art/panel0.webp';
import swing from '@/assets/art/panel1.webp';
import beam from '@/assets/art/panel2.webp';
import ferry from '@/assets/art/panel3.webp';

/* shots of the real hero in the real city; the second value keeps his face in the strip when it is cut low on phones */
const panels: [string, string][] = [
  [first, '50% 12%'],
  [swing, '50% 34%'],
  [ferry, '50% 20%'],
  [beam, '50% 10%'],
];

export const OriginArt = ({scene}: {scene: number}) => (
  <img
    src={panels[scene][0]}
    style={{objectPosition: panels[scene][1]}}
    width="640"
    height="320"
    alt=""
    loading="lazy"
    decoding="async"
  />
);
