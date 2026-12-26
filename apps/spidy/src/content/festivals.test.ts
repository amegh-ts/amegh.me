import {describe, expect, it} from 'vitest';
import {FESTIVAL_IDS, festivalsOn, kozhikodeToday, lineFor, phaseOn, RINGS, ringsOn, SPANS} from './festivals';

const on = (date: string, hour = 12) => festivalsOn({date, hour});

describe('festivals', () => {
  it('takes the day of Kozhikode, not of the visitor', () => {
    expect(kozhikodeToday(new Date('2026-12-24T19:00:00Z'))).toEqual({date: '2026-12-25', hour: 0});
  });

  it('dresses for Christmas from 1 December to 6 January', () => {
    expect(on('2026-11-30')).toEqual([]);
    expect(on('2026-12-01')).toEqual(['christmas']);
    expect(on('2026-12-25')).toEqual(['christmas']);
    expect(on('2027-01-06')).toEqual(['christmas']);
    expect(on('2027-01-07')).toEqual([]);
  });

  it('holds two at once, the shorter one first', () => {
    expect(on('2026-12-31')).toEqual(['newyear', 'christmas']);
    expect(on('2027-01-01')).toEqual(['newyear', 'christmas']);
  });

  it('starts Eid on the evening before', () => {
    expect(on('2026-03-19', 16)).toEqual([]);
    expect(on('2026-03-19', 17)).toEqual(['eid']);
    expect(on('2026-03-21')).toEqual(['eid']);
    expect(on('2026-03-22')).toEqual([]);
    expect(on('2027-05-17')).toEqual(['bakrid']);
  });

  it('knows the single days and the seasons', () => {
    expect(on('2026-04-08')).toEqual(['vishu']);
    expect(on('2026-04-17')).toEqual([]);
    expect(on('2026-11-08')).toEqual(['deepavali']);
    expect(on('2026-11-24')).toEqual(['karthika']);
    expect(on('2027-11-13')).toEqual([]);
    expect(on('2027-01-22')).toEqual(['litfest']);
    expect(on('2030-06-23')).toEqual(['cityoflit']);
    expect(on('2030-08-15')).toEqual(['independence']);
  });

  it('can be asked for in the address', () => {
    const today = {date: '2026-12-25', hour: 12};
    expect(festivalsOn(today, 'onam')).toEqual(['onam']);
    expect(festivalsOn(today, 'none')).toEqual([]);
    expect(festivalsOn(today, 'nonsense')).toEqual(['christmas']);
  });

  it('grows the pookalam from Atham to Thiruvonam', () => {
    const rings = ['16', '18', '20', '22', '24', '26', '28'].map(d => ringsOn(`2026-08-${d}`));
    expect(rings[0]).toBe(1);
    expect(rings.slice(-2)).toEqual([RINGS, RINGS]);
    expect([...rings].sort()).toEqual(rings);
    expect(ringsOn('2027-09-03')).toBe(1);
    expect(ringsOn('2027-09-12')).toBe(RINGS);
  });

  it('keeps the table in order', () => {
    for (const s of SPANS.filter(s => s.from.length > 5)) expect(s.to >= s.from).toBe(true);
  });

  it('has the forecast Thrikkarthika of 2027, inside Christmas', () => {
    expect(on('2027-12-12')).toEqual(['karthika', 'christmas']);
  });
});

describe('the lines', () => {
  const say = (id: (typeof FESTIVAL_IDS)[number], date: string, hour = 12) => lineFor(id, {date, hour});
  /* first, middle and last day of every festival, by day and by night */
  const days: Record<(typeof FESTIVAL_IDS)[number], string[]> = {
    christmas: ['2026-12-01', '2026-12-25', '2027-01-06'],
    newyear: ['2026-12-31', '2027-01-01'],
    republic: ['2027-01-26'],
    independence: ['2027-08-15'],
    piravi: ['2027-11-01'],
    vishu: ['2027-04-08', '2027-04-12', '2027-04-16'],
    onam: ['2026-08-16', '2026-08-21', '2026-08-28'],
    eid: ['2026-03-19', '2026-03-20', '2026-03-21'],
    bakrid: ['2026-05-27', '2026-05-28', '2026-05-29'],
    deepavali: ['2026-11-08'],
    karthika: ['2026-11-24'],
    litfest: ['2027-01-21', '2027-01-22', '2027-01-24'],
    cityoflit: ['2027-06-23'],
  };

  it('is short, plain and never shouts, on every day and at any hour', () => {
    for (const id of FESTIVAL_IDS)
      for (const date of days[id])
        for (const hour of [9, 20]) {
          const line = say(id, date, hour);
          expect(line.split(' ').length, line).toBeLessThanOrEqual(9);
          expect(line).not.toContain('!');
        }
  });

  it('knows where a day falls', () => {
    const phase = (date: string) => phaseOn('christmas', {date, hour: 12});
    expect(['2026-12-01', '2026-12-24', '2026-12-25', '2026-12-31', '2027-01-06'].map(phase)).toEqual([
      'before',
      'eve',
      'day',
      'after',
      'after',
    ]);
    expect(phaseOn('onam', {date: '2026-08-25', hour: 9})).toBe('eve');
    expect(phaseOn('onam', {date: '2026-08-28', hour: 9})).toBe('after');
    expect(phaseOn('eid', {date: '2026-03-19', hour: 18})).toBe('eve');
    expect(phaseOn('vishu', {date: '2027-04-14', hour: 9})).toBe('eve');
  });

  it('speaks of tonight only at night', () => {
    expect(say('karthika', '2026-11-24', 9)).not.toContain('tonight');
    expect(say('karthika', '2026-11-24', 20)).toContain('tonight');
    expect(say('christmas', '2026-12-24', 9)).not.toBe(say('christmas', '2026-12-24', 20));
    expect(say('newyear', '2026-12-31', 9)).not.toBe(say('newyear', '2026-12-31', 23));
  });

  it('does not speak of the old year on the first day of the new', () => {
    expect(say('newyear', '2027-01-01', 0)).toBe("New Year's Day in Kozhikode");
  });

  it('says the pookalam is full from Thiruvonam, not growing', () => {
    expect(say('onam', '2026-08-18')).toContain('grows');
    expect(say('onam', '2026-08-26')).toContain('full');
    expect(say('onam', '2026-08-28')).not.toContain('grows');
  });

  it('opens and closes the literature festival', () => {
    expect(say('litfest', '2027-01-21')).toContain('opens');
    expect(say('litfest', '2027-01-24')).toContain('Last day');
  });
});
