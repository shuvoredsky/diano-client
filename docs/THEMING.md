# DIANO Storefront (`diano-client`) — Theming & Single-Place Brand Colors

## 1. How to Change Brand Colors (Edit 2–3 Lines in ONE Place)

Open [`src/styles/theme.css`](../src/styles/theme.css) and edit the **`BRAND — EDIT HERE`** block at the top of the file:

```css
:root {
  --brand-primary: #146b45;    /* Primary buttons, links, active borders, focus rings */
  --brand-secondary: #dcefe3;  /* Soft surface tint, badges, mint hover states */
  --brand-accent: #1dbf7a;     /* High-contrast dark-mode primary text/ring accent */
}
```

Every other semantic token across light and dark modes (`--background`, `--foreground`, `--primary`, `--primary-deep`, `--mint`, `--secondary`, `--muted`, `--border`, `--input`, `--ring`, `--scrim`, shadows) derives automatically using CSS `color-mix(in srgb, ...)`.

## 2. Verify WCAG AA Contrast

After editing the brand colors, run:

```bash
npm run check:contrast
```

This evaluates all 12 critical light and dark token pairs (`foreground/background`, `primary-foreground/primary`, `primary/background`, `white/primary-deep`, `secondary-foreground/secondary`, `ring/background`) and **fails with exit code 1** if any text pair drops below `4.5:1` or any UI ring drops below `3.0:1`.

## 3. What to Do If Contrast Fails

- **Light `primary-foreground on primary` or `primary on background` fails (`< 4.5:1`):** Darken `--brand-primary` slightly (target relative luminance `<= 0.14`).
- **Dark `primary text on background` fails (`< 4.5:1`):** Lighten `--brand-accent` slightly so it pops cleanly against the dark forest background.
- **Light `secondary-foreground on secondary` fails:** Keep `--brand-secondary` light/pastel so dark foreground text stays crisp.

## 4. Dark Mode Derivation Rules

- Dark surfaces (`--background`, `--card`, `--mint`, `--secondary`, `--border`) mix `14%–38%` of `--brand-primary` into deep charcoal (`#080f0c`–`#152922`), keeping the dark theme cohesive with any chosen brand hue without glowing or washing out.
- Dark `--primary` uses `--brand-accent` (bright, `>= 7:1` against dark surfaces), while `--primary-deep` (`bg-forest`) stays `--brand-primary` so white text on buttons/badges remains `>= 4.5:1`.

