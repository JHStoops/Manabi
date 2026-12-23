import { contrastRatio, readableOn, strengthened } from './contrast';
import { sakuraDark, sakuraLight } from './sakura';
import { themes } from './themes';

const ink = sakuraLight.colors.text;

describe('readableOn', () => {
  it('computes WCAG contrast ratios', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21);
    expect(contrastRatio('#ffffff', '#e8822a')).toBeCloseTo(2.74, 1);
  });

  it('picks dark ink on light colors and white on dark ones', () => {
    expect(readableOn('#e8822a', '#ffffff', ink)).toBe(ink);
    expect(readableOn('#f2c230', '#ffffff', ink)).toBe(ink);
    expect(readableOn(sakuraLight.lessonColors.kanji, '#ffffff', ink)).toBe('#ffffff');
  });

  it('gives every lesson and section color an icon color of at least 3:1', () => {
    for (const bg of [...Object.values(sakuraLight.lessonColors), ...sakuraLight.sectionColors]) {
      expect(contrastRatio(bg, readableOn(bg, '#ffffff', ink))).toBeGreaterThanOrEqual(3);
    }
  });

  it('gives the feedback colors 3:1 on the surface in both modes (NFR-31 icons)', () => {
    for (const { colors } of [sakuraLight, sakuraDark]) {
      for (const color of [colors.correct, colors.tryAgain, colors.wrong]) {
        expect(contrastRatio(colors.surface, color)).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('strengthened', () => {
  it('leaves a color that is strong enough, and goes no further than it must', () => {
    expect(strengthened('#767676', '#000000', '#ffffff', 3)).toBe('#767676');
    const seen = contrastRatio(strengthened('#eeeeee', '#000000', '#ffffff', 3), '#ffffff');
    expect(seen).toBeGreaterThanOrEqual(3);
    expect(seen).toBeLessThan(4);
  });

  it('gives the character to trace 3:1 in every theme (WCAG 1.4.11)', () => {
    for (const { colors } of themes) {
      const outline = strengthened(colors.border, colors.text, colors.surface, 3);
      expect(contrastRatio(outline, colors.surface)).toBeGreaterThanOrEqual(3);
    }
  });
});
