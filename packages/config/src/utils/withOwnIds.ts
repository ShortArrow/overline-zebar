import { generateId } from './generateId';

/**
 * The same items in the same order, each under an id no other item has.
 *
 * An item whose id is empty, or is the id of an item before it, gets a new
 * id; every other item is returned as it is. A new id is never one that an
 * item of the list already has.
 */
export function withOwnIds<T extends { id: string }>(items: T[]): T[] {
  const present = new Set(items.map((item) => item.id));
  const seen = new Set<string>();
  return items.map((item) => {
    if (item.id !== '' && !seen.has(item.id)) {
      seen.add(item.id);
      return item;
    }
    let id = generateId();
    while (id === '' || present.has(id)) {
      id = generateId();
    }
    present.add(id);
    return { ...item, id };
  });
}
