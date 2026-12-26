/* the rhythm: quiet, then one thing happens, then quiet again. The round is about half a minute,
   and which version of him turns up moves on each time round. */

const HOME = 'Not from around here';
const VERSIONS = [
  ['print', 'Variant: newsprint'],
  ['pencil', 'Variant: still in pencils'],
  ['noir', 'Variant: noir'],
  ['coat', 'Variant: another coat of paint'],
] as const;

type Beat = 'burst' | 'version' | 'pulse';
const ROUND: [wait: number, beat: Beat][] = [
  [1300, 'burst'],
  [3200, 'version'],
  [5200, 'pulse'],
  [3000, 'burst'],
  [4200, 'version'],
  [4600, 'pulse'],
  [2400, 'burst'],
  [5400, 'version'],
];

export function makeBeats(root: HTMLElement, burst: () => void) {
  const tag = root.querySelector<HTMLElement>('.tag')!;
  const pulse = root.querySelector<HTMLElement>('.pulse')!;
  const web = root.querySelector<HTMLElement>('.web')!;
  let timers: number[] = [];
  let at = 0;
  let version = 0;

  const later = (wait: number, run: () => void) => timers.push(window.setTimeout(run, wait));

  function rest() {
    delete root.dataset.version;
    tag.textContent = HOME;
  }

  function become() {
    const [name, label] = VERSIONS[version++ % VERSIONS.length]!;
    root.dataset.version = name;
    tag.textContent = label;
    later(1900, () => {
      rest();
      burst();
    });
  }

  /* a tremor runs from the hub out to the torn place, which answers */
  function tremor() {
    const {width, height} = web.getBoundingClientRect();
    pulse.animate(
      [
        {opacity: 0, transform: 'none'},
        {opacity: 1, offset: 0.15},
        {opacity: 1, offset: 0.85},
        {opacity: 0, transform: `translate(${width * 0.387}px, ${height * -0.138}px)`},
      ],
      {duration: 900, easing: 'ease-in'},
    );
    root
      .querySelector('.node')!
      .animate([{scale: 1}, {scale: 1.35}, {scale: 1}], {delay: 850, duration: 700, easing: 'ease-in-out'});
  }

  function next() {
    const [wait, beat] = ROUND[at++ % ROUND.length]!;
    later(wait, () => {
      if (beat === 'burst') burst();
      else if (beat === 'version') become();
      else tremor();
      next();
    });
  }

  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    rest();
  }

  return {
    start() {
      stop();
      next();
    },
    stop,
  };
}
