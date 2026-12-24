import { describe, expect, it } from 'vitest';
import { hasDates, inOrder } from '../src/order';
import type { Item } from '../src/types';

const movie = (name: string, added?: number, id = name): Item => ({ id, kind: 'movie', name, categoryId: '1', added });
const names = (items: Item[]) => items.map((i) => i.name);

describe('order', () => {
  it('leaves the list as the provider sent it until one is chosen', () => {
    const items = [movie('b'), movie('a')];
    expect(inOrder(items, undefined)).toBe(items);
  });

  it('sorts by name both ways, without changing the original', () => {
    const items = [movie('Rocky 10'), movie('amber'), movie('Élan'), movie('[Harbor]'), movie('Rocky 2'), movie('Zero')];
    expect(names(inOrder(items, 'az'))).toEqual(['amber', 'Élan', '[Harbor]', 'Rocky 2', 'Rocky 10', 'Zero']);
    expect(names(inOrder(items, 'za'))).toEqual(['Zero', 'Rocky 10', 'Rocky 2', '[Harbor]', 'Élan', 'amber']);
    expect(items[0].name).toBe('Rocky 10');
  });

  it('sorts Arabic names, whichever way the alef is written', () => {
    expect(names(inOrder([movie('تاج'), movie('أمل'), movie('باب'), movie('اسم')], 'az'))).toEqual(['اسم', 'أمل', 'باب', 'تاج']);
  });

  it('sorts by date both ways, with undated titles last', () => {
    const items = [movie('b', 20), movie('none'), movie('c', 30), movie('a', 10)];
    expect(names(inOrder(items, 'oldest'))).toEqual(['a', 'b', 'c', 'none']);
    expect(names(inOrder(items, 'newest'))).toEqual(['c', 'b', 'a', 'none']);
  });

  it('follows the numbers of titles added together', () => {
    const items = [movie('x', 5, '9'), movie('y', 5, '10'), movie('z', 5, '8')];
    expect(names(inOrder(items, 'newest'))).toEqual(['y', 'x', 'z']);
    expect(names(inOrder(items, 'oldest'))).toEqual(['z', 'x', 'y']);
  });

  it('keeps equal titles in place', () => {
    const items = Array.from({ length: 40 }, (_, i) => movie('Same', undefined, `id${i}`));
    for (const order of ['az', 'za', 'oldest', 'newest'] as const) expect(inOrder(items, order)).toEqual(items);
  });

  it('knows whether a playlist has dates', () => {
    expect(hasDates([movie('a'), movie('b', 3)])).toBe(true);
    expect(hasDates([movie('a')])).toBe(false);
  });
});
