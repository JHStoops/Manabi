import type { ColorMode, Theme as ThemeName } from '@manabi/core';
import {
  fontSizes,
  lessonColors,
  radii,
  sakuraDark,
  sakuraLight,
  spacing,
  stageColors,
} from './sakura';
import type { ManabiTheme } from './types';

// FR-166, Product Spec section 10. Palettes are the five themes' own colors; the feedback colors
// and lesson-type colors are shared so their meaning never changes (NFR-31).
type Palette = Omit<ManabiTheme['colors'], 'correct' | 'tryAgain' | 'wrong'>;

const palettes: Record<Exclude<ThemeName, 'sakura'>, { light: Palette; dark: Palette }> = {
  // Whisked tea: a yellow-leaning leaf green on pale tea, not a generic UI green.
  matcha: {
    light: {
      background: '#f6f7f3',
      surface: '#ffffff',
      text: '#1d2217',
      textMuted: '#5a6150',
      primary: '#4d6b1f',
      primaryText: '#ffffff',
      border: '#dfe2d7',
    },
    dark: {
      background: '#131510',
      surface: '#1d2018',
      text: '#eef0e8',
      textMuted: '#a5aa99',
      primary: '#a9c96e',
      primaryText: '#13170e',
      border: '#32372b',
    },
  },
  // Open sea: blue with a teal lean, on a pale water tint.
  umi: {
    light: {
      background: '#f4f7f8',
      surface: '#ffffff',
      text: '#13222a',
      textMuted: '#52626a',
      primary: '#00668f',
      primaryText: '#ffffff',
      border: '#dbe3e6',
    },
    dark: {
      background: '#10161a',
      surface: '#192126',
      text: '#e9f0f3',
      textMuted: '#9cabb2',
      primary: '#66c5e9',
      primaryText: '#08171f',
      border: '#2c383e',
    },
  },
  yuyake: {
    light: {
      background: '#faf7f4',
      surface: '#ffffff',
      text: '#281c15',
      textMuted: '#6b5c53',
      primary: '#bd3f04',
      primaryText: '#ffffff',
      border: '#e9e0d9',
    },
    dark: {
      background: '#171311',
      surface: '#221c19',
      text: '#f5eeea',
      textMuted: '#b1a49c',
      primary: '#ff9a5c',
      primaryText: '#1d120d',
      border: '#3b322d',
    },
  },
  sumi: {
    light: {
      background: '#ffffff',
      surface: '#ffffff',
      text: '#000000',
      textMuted: '#3d3d3d',
      primary: '#000000',
      primaryText: '#ffffff',
      border: '#595959',
    },
    dark: {
      background: '#000000',
      surface: '#111111',
      text: '#ffffff',
      textMuted: '#c8c8c8',
      primary: '#ffffff',
      primaryText: '#000000',
      border: '#bfbfbf',
    },
  },
};

// Path section bands in each theme's own family, so the path itself reads as the theme.
// Dark pages get lighter bands, for 3:1 against the background (WCAG 1.4.11); titles pick black
// or white text. Sumi stays ink: dark grays on paper, light grays on black.
const bands: Record<Exclude<ThemeName, 'sakura'>, { light: string[]; dark: string[] }> = {
  matcha: {
    light: ['#3f6b22', '#5e6a1c', '#1f6a4e', '#6e5530', '#46613a'],
    dark: ['#86b95a', '#b0b54a', '#5fbf98', '#c4a46a', '#8fb07e'],
  },
  umi: {
    light: ['#00668f', '#00707a', '#2d55a0', '#1b6563', '#41608c'],
    dark: ['#4fb3e0', '#3fc1c9', '#7f9ff0', '#5cc2b8', '#8fa9d6'],
  },
  yuyake: {
    light: ['#b83a0b', '#b4232a', '#9c3d12', '#a3305f', '#7b3a96'],
    dark: ['#f2884a', '#f0706a', '#e0a050', '#e57aa3', '#b88ae0'],
  },
  sumi: {
    light: ['#000000', '#3d3d3d', '#262626', '#525252', '#141414'],
    dark: ['#ffffff', '#c8c8c8', '#e6e6e6', '#a8a8a8', '#d6d6d6'],
  },
};

function build(name: ThemeName, mode: 'light' | 'dark'): ManabiTheme {
  const base = mode === 'light' ? sakuraLight : sakuraDark;
  if (name === 'sakura') return base;
  return {
    name,
    mode,
    colors: { ...base.colors, ...palettes[name][mode] },
    lessonColors,
    stageColors,
    sectionColors: bands[name][mode],
    spacing,
    radii,
    fontSizes,
  };
}

/** All ten theme objects. */
export const themes: ManabiTheme[] = (
  ['sakura', 'matcha', 'umi', 'yuyake', 'sumi'] as const
).flatMap((name) => [build(name, 'light'), build(name, 'dark')]);

/** The theme for a setting; `system` follows the device's preference. */
export function themeFor(name: ThemeName, colorMode: ColorMode, systemDark: boolean): ManabiTheme {
  const dark = colorMode === 'system' ? systemDark : colorMode === 'dark';
  return themes.find((t) => t.name === name && t.mode === (dark ? 'dark' : 'light'))!;
}
