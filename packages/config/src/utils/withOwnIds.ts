import { isObject } from './deepMerge';
import { generateId } from './generateId';

/**
 * The same items in the same order, each object among them under an id no
 * other item has.
 *
 * An object whose id is not a string, is empty, or is the id of an item
 * before it, comes back as a copy with a new id; every other item is returned
 * as it is, also one that is not an object. A new id is never one that an
 * item of the list already has.
 */
export function withOwnIds<T>(items: T[]): T[] {
  const idOf = (item: unknown) =>
    isObject(item) && typeof item.id === 'string' ? item.id : '';
  const present = new Set(items.map(idOf));
  const seen = new Set<string>();
  return items.map((item) => {
    const id = idOf(item);
    if (!isObject(item) || (id !== '' && !seen.has(id))) {
      seen.add(id);
      return item;
    }
    let newId = generateId();
    while (newId === '' || present.has(newId)) {
      newId = generateId();
    }
    present.add(newId);
    return { ...item, id: newId };
  });
}
