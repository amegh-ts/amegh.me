/* one glitch: for a moment he is cut into bands and some of them are other versions of him.
   The bands stay put while their offsets jump, so no spot changes brightness more than twice. */

const FRAMES = 6;
const STEP = 110;
/** never closer together than this, however fast somebody taps (at most one a second and a bit) */
const REST = 1200;

const between = (low: number, high: number) => low + Math.random() * (high - low);

export function makeGlitch(root: HTMLElement) {
  const find = (name: string) => root.querySelector<HTMLElement>(name)!;
  const me = find('.me');
  const layers = [...root.querySelectorAll<HTMLElement>('.layer')];
  const ghosts = [...root.querySelectorAll<HTMLElement>('.ghost')];
  let timer = 0;
  let last = -REST;

  function calm() {
    clearTimeout(timer);
    for (const part of [me, ...layers, ...ghosts]) part.removeAttribute('style');
    /* settle while transitions are still off, so the other versions cut out and do not fade */
    void me.offsetWidth;
    if (getComputedStyle(me).opacity) root.classList.remove('glitching');
  }

  function burst() {
    const now = performance.now();
    if (now - last < REST) return;
    last = now;
    calm();

    /* three bands give way to other versions, the rest stays him */
    const bands: [number, number][] = [20, 40, 58].map(top => {
      const from = top + between(0, 6);
      return [from, from + between(6, 12)];
    });
    const versions = [...layers].sort(() => Math.random() - 0.5).slice(0, bands.length);
    const kept: string[] = [];
    let edge = 0;
    for (const [from, to] of [...bands, [100, 100]]) {
      kept.push(`0 ${edge}%`, `100% ${edge}%`, `100% ${from}%`, `0 ${from}%`);
      edge = to;
    }

    let frame = 0;
    const step = () => {
      if (frame === FRAMES) return calm();
      root.classList.add('glitching');
      const reach = frame === FRAMES - 1 ? 8 : 34;
      me.style.clipPath = `polygon(${kept.join(',')})`;
      versions.forEach((layer, i) => {
        const [from, to] = bands[i]!;
        layer.style.opacity = '1';
        layer.style.clipPath = `inset(${from}% 0 ${100 - to}% 0)`;
        layer.style.translate = `${between(-reach, reach)}px 0`;
      });
      ghosts.forEach((ghost, i) => {
        ghost.style.opacity = '0.6';
        ghost.style.translate = `${(i ? 1 : -1) * between(5, reach)}px 0`;
      });
      root.style.setProperty('--slip', `${between(-9, 9)}px`);
      /* the two slices stay a fair part of the heading deep: a sliver reads as a line struck through it */
      root.style.setProperty('--cut', `${between(8, 26)}%`);
      root.style.setProperty('--rest', `${between(42, 52)}%`);
      frame++;
      timer = window.setTimeout(step, STEP);
    };
    step();
  }

  return {burst, calm};
}
