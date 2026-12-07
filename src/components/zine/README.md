# Zine blocks

Every file in this folder is a block you can drop into any zine, with no import needed.
In a zine's `index.mdx`, just write the tag:

```mdx
<Ransom>Burn it down</Ransom>

<Spread>
  <Cutout tilt={-3}>Left page words.</Cutout>
  <Cutout tilt={2} colour="#ff86cc">Right page words.</Cutout>
</Spread>

<Stamp>Denied</Stamp>
```

To add a new block: make `MyBlock.astro` here. It shows up in every zine automatically as `<MyBlock>`.
Keep each block's styles inside its own `<style>` tag so blocks never fight each other.

Accessibility rules for blocks:
- Decorative chaos is `aria-hidden="true"`; the real words are always there for screen readers (see `Ransom.astro`).
- Text on any colour still needs 4.5:1 contrast.
- Movement goes through the `.calm` class so the Pause motion button stops it.
