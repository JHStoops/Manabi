import { useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import { Zap } from 'lucide-react';
import type { ActiveBooster } from '@manabi/core';

const Chip = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(1)};
  padding: ${({ theme }) => theme.spacing(1)} ${({ theme }) => theme.spacing(3)};
  border-radius: ${({ theme }) => theme.radii.pill};
  background: ${({ theme }) => theme.colors.primary};
  color: ${({ theme }) => theme.colors.primaryText};
  font-size: ${({ theme }) => theme.fontSizes.small};
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  white-space: nowrap;
`;

/**
 * FR-169: the active XP booster's multiplier and a live countdown. The timer runs in real time
 * from the server's end time, and the chip disappears once it expires.
 */
export function BoosterChip({ booster }: { booster: ActiveBooster | null }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(Date.now);
  const endsAt = booster ? Date.parse(booster.endsAt) : 0;
  const left = Math.ceil((endsAt - now) / 1000);
  useEffect(() => {
    if (!endsAt) return;
    setNow(Date.now());
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= endsAt) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [endsAt]);
  if (!booster || left <= 0) return null;

  const time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return (
    <Chip role="timer" aria-label={t('booster.label', { multiplier: booster.multiplier, time })}>
      <Zap size={16} fill="currentColor" aria-hidden="true" />
      <span aria-hidden="true">{`${booster.multiplier}x · ${time}`}</span>
    </Chip>
  );
}
