import {describe, expect, it} from 'vitest';
import {shownPath, universeOf} from './address';

describe('shownPath', () => {
  it('reads an encoded address back', () => {
    expect(shownPath('/%3Cimg%20src=x%3E')).toBe('/<img src=x>');
  });
  it('keeps a broken escape as typed', () => {
    expect(shownPath('/50%')).toBe('/50%');
  });
  it('drops characters that reorder text', () => {
    expect(shownPath('/a%E2%80%AEb%00c')).toBe('/abc');
  });
  it('shortens a long address in the middle', () => {
    const shown = shownPath(`/${'a'.repeat(5000)}end`);
    expect([...shown]).toHaveLength(90);
    expect(shown.endsWith('end')).toBe(true);
  });
});

describe('universeOf', () => {
  it('gives one address one number', () => {
    expect(universeOf('/nope')).toBe(universeOf('/nope'));
    expect(universeOf('/nope')).toMatch(/^Universe 404-\d{4}$/);
    expect(universeOf('/nope')).not.toBe(universeOf('/nope2'));
  });
});
