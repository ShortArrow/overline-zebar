/**
 * Writes a font name as one quoted CSS family name. Whatever the name holds,
 * the result is a single string, so it adds no family and no declaration.
 */
export function fontFamilyCss(family: string): string {
  return `'${family.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}
