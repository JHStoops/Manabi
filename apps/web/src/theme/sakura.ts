import type { ManabiTheme } from './types';

// The design tokens every theme shares, and the default theme. Pages are near neutral, with only a
// hint of the theme; its color is kept for actions and progress.
export const spacing = (units: number): string => `${units * 4}px`;
export const radii = { small: '10px', medium: '14px', large: '22px', pill: '999px' };
export const fontSizes = { small: '0.875rem', body: '1rem', title: '1.375rem', display: '2rem' };
// Each at least 3:1 under a white icon and against every theme's page (WCAG 1.4.11).
export const lessonColors = {
  vocabulary: '#2673d9',
  kanji: '#8449d1',
  grammar: '#23864b',
  listening: '#c75f18',
  review: '#a87600',
};
// Mid-tones: at least 3:1 against every theme's surface, light and dark (WCAG 1.4.11).
export const stageColors = {
  learning: '#e0245e',
  familiar: '#ab47bc',
  strong: '#2a7fd4',
  mastered: '#388e3c',
  retired: '#7a7a7a',
};
// Sakura's path bands: blossom, plum, beni red, wisteria, bark. Band titles pick black or white
// text by contrast (WCAG AA); each theme has its own set in themes.ts.
export const sectionColors = ['#b0306a', '#8a3f88', '#a3384f', '#6b4a96', '#86503a'];
// Lighter on dark pages, for 3:1 against the background (WCAG 1.4.11).
export const darkSectionColors = ['#e0679a', '#c27ac0', '#e07a8a', '#a48ad6', '#c8906e'];

export const sakuraLight: ManabiTheme = {
  name: 'sakura',
  mode: 'light',
  colors: {
    background: '#f8f6f7',
    surface: '#ffffff',
    text: '#241b20',
    textMuted: '#65595f',
    primary: '#bf1f5c',
    primaryText: '#ffffff',
    border: '#e5dfe2',
    correct: '#2e7d32',
    tryAgain: '#a15c00',
    wrong: '#c62828',
  },
  lessonColors,
  stageColors,
  sectionColors,
  spacing,
  radii,
  fontSizes,
};

export const sakuraDark: ManabiTheme = {
  name: 'sakura',
  mode: 'dark',
  colors: {
    background: '#161315',
    surface: '#201c1e',
    text: '#f3eef0',
    textMuted: '#aba1a6',
    primary: '#f291b4',
    primaryText: '#2a0d18',
    border: '#383134',
    correct: '#66bb6a',
    tryAgain: '#ffb74d',
    wrong: '#ef5350',
  },
  lessonColors,
  stageColors,
  sectionColors: darkSectionColors,
  spacing,
  radii,
  fontSizes,
};
