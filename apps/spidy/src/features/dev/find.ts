/* the filter box: hides what does not carry the words typed, in its own name or in its row's */

export const matches = (asked: string, ...names: string[]) => {
  const text = names.join(' ').toLowerCase();
  return asked
    .toLowerCase()
    .split(/\s+/)
    .every(word => text.includes(word));
};

export function filter(root: HTMLElement, asked: string) {
  const q = asked.trim();
  for (const row of root.querySelectorAll<HTMLElement>('[data-find]')) {
    const name = row.dataset.find!;
    const controls = row.querySelectorAll<HTMLElement>('button, a, select, input');
    let any = matches(q, name);
    for (const control of controls) {
      const shown = !q || matches(q, name, control.textContent ?? '', control.getAttribute('aria-label') ?? '');
      control.hidden = !shown;
      any ||= shown;
    }
    row.hidden = !!q && !any;
  }
  for (const group of root.querySelectorAll<HTMLElement>('[data-group]'))
    group.hidden = !!q && !group.querySelector('[data-find]:not([hidden])');
}
