/* Every .astro file in src/components/zine/ becomes a tag you can use in any zine. */
const mods = import.meta.glob('../components/zine/*.astro', { eager: true }) as Record<string, { default: unknown }>;
export const zineBlocks = Object.fromEntries(
  Object.entries(mods).map(([path, mod]) => [path.split('/').pop()!.replace('.astro', ''), mod.default]),
);
