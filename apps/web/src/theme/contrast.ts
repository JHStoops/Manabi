// WCAG 2.x relative luminance and contrast ratio for #rrggbb colors.
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

/** Whichever of `light` and `dark` contrasts more with `background` (WCAG 1.4.11, NFR-31). */
export function readableOn(background: string, light: string, dark: string): string {
  return contrastRatio(background, light) >= contrastRatio(background, dark) ? light : dark;
}

/**
 * The color nearest `color`, on its way to `toward`, with a contrast of `ratio` on `background`
 * (WCAG 1.4.11), for what must stay faint and still be seen. All in `#rrggbb`.
 */
export function strengthened(
  color: string,
  toward: string,
  background: string,
  ratio: number,
): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  for (let share = 0; share < 1; share += 0.05) {
    const mixed = `#${[0, 1, 2]
      .map((i) => Math.round(channel(color, i) * (1 - share) + channel(toward, i) * share))
      .map((value) => value.toString(16).padStart(2, '0'))
      .join('')}`;
    if (contrastRatio(mixed, background) >= ratio) return mixed;
  }
  return toward;
}
