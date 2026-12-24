/** the event is on the city itself, not on a card, a link or a window */
export const onPage = (e: Event) => !(e.target as Element).closest?.('a,button,.copy,dialog');
