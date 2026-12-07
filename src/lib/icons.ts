/* Every .svg in src/icons/ is available by its file name: icon('toolkit') -> src/icons/toolkit.svg */
const files = import.meta.glob('/src/icons/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
export function icon(name: string) {
  const svg = files[`/src/icons/${name}.svg`];
  if (!svg) throw new Error(`No icon called "${name}". Add src/icons/${name}.svg`);
  return svg.replace('<svg ', '<svg aria-hidden="true" focusable="false" ');
}
