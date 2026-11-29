import { act, render, screen } from '@testing-library/react';
import '../../i18n';
import { ThemeProvider } from '@emotion/react';
import { sakuraLight } from '../../theme';
import { BoosterChip } from './BoosterChip';

// FR-169: the booster countdown on the Learn tab and in the player.
describe('BoosterChip', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-11-28T12:00:00Z'));
  });
  afterEach(() => jest.useRealTimers());

  const renderChip = (endsAt: string | null) =>
    render(
      <ThemeProvider theme={sakuraLight}>
        <BoosterChip booster={endsAt ? { multiplier: 2, endsAt } : null} />
      </ThemeProvider>,
    );

  it('counts down in real time and disappears at expiry', () => {
    renderChip('2026-11-28T12:01:05Z');
    expect(screen.getByRole('timer', { name: '2x XP booster, 1:05 left' })).toBeTruthy();
    act(() => jest.advanceTimersByTime(6000));
    expect(screen.getByRole('timer').textContent).toBe('⚡ 2x · 0:59');
    act(() => jest.advanceTimersByTime(59_000));
    expect(screen.queryByRole('timer')).toBeNull();
  });

  it('shows nothing without a booster or after it ended', () => {
    renderChip(null);
    expect(screen.queryByRole('timer')).toBeNull();
    renderChip('2026-11-28T11:59:00Z');
    expect(screen.queryByRole('timer')).toBeNull();
  });
});
