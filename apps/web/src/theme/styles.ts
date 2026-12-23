import { css } from '@emotion/react';
import type { Theme } from '@emotion/react';

// Shared style objects (SDD section 9). IF-03: tap targets of at least 44 px and a visible focus.
export const tapTarget = (theme: Theme) => css`
  min-width: 44px;
  min-height: 44px;
  &:focus-visible {
    outline: 3px solid ${theme.colors.primary};
    outline-offset: 2px;
  }
`;

/** Product Spec section 10: a button with a pressed-down state; `ledge` colors its lower edge. */
export const pressable = (ledge: string) => css`
  box-shadow: 0 3px 0 ${ledge};
  transition:
    background-color 120ms,
    transform 80ms,
    box-shadow 80ms;
  &:active:not(:disabled):not([aria-disabled='true']) {
    transform: translateY(3px);
    box-shadow: 0 0 0 ${ledge};
  }
`;

/** The ledge under a filled control: its color, darkened. */
export const ledgeOf = (color: string) => `color-mix(in srgb, ${color} 72%, #000)`;

export const primaryLedge = (theme: Theme) => ledgeOf(theme.colors.primary);

/** `color` washed into the surface: a quiet fill that still reads as that color. */
export const wash = (theme: Theme, color: string, percent = 10) =>
  `color-mix(in srgb, ${color} ${percent}%, ${theme.colors.surface})`;

/** A quiet neutral fill: tracks, wells and hovered rows. */
export const well = (theme: Theme) =>
  `color-mix(in srgb, ${theme.colors.text} 7%, ${theme.colors.surface})`;

/** NFR-30, WCAG 1.4.11: a field's edge, at least 3:1 on the surface. */
export const fieldEdge = (theme: Theme) =>
  `color-mix(in srgb, ${theme.colors.textMuted} 80%, ${theme.colors.surface})`;

/** Something floating over the page: a menu, a popover, the word card. */
export const floating = (theme: Theme) => css`
  border: 1px solid ${theme.colors.border};
  border-radius: ${theme.radii.medium};
  background: ${theme.colors.surface};
  color: ${theme.colors.text};
  box-shadow:
    0 2px 4px rgb(0 0 0 / 8%),
    0 12px 32px rgb(0 0 0 / 18%);
`;

/** A panel that sits on the page and holds one group of things. */
export const panel = (theme: Theme) => css`
  border: 1px solid ${theme.colors.border};
  border-radius: ${theme.radii.large};
  background: ${theme.colors.surface};
`;

/** Text for screen readers only. */
export const visuallyHidden = css`
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;
