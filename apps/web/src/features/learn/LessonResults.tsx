import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { Target, Zap } from 'lucide-react';
import { panel, wash } from '../../theme';
import { levelProgress } from '@manabi/core';
import { AddToList } from '../library/AddToList';

export const Stats = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing(3)};
  margin: ${({ theme }) => theme.spacing(5)} 0 ${({ theme }) => theme.spacing(4)};
`;

const Tile = styled.p`
  flex: 1 1 9rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing(2)};
  min-height: 72px;
  margin: 0;
  padding: ${({ theme }) => theme.spacing(3)};
  border-radius: ${({ theme }) => theme.radii.large};
  background: ${({ theme }) => wash(theme, theme.colors.primary, 12)};
  font-size: 1.125rem;
  font-weight: 600;
  svg {
    flex: none;
    color: ${({ theme }) => theme.colors.primary};
  }
`;

/** One result of a finished session: the XP earned or the accuracy. */
export function Stat({ kind, children }: { kind: 'xp' | 'accuracy'; children: ReactNode }) {
  const Icon = kind === 'xp' ? Zap : Target;
  return (
    <Tile>
      <Icon size={24} aria-hidden="true" />
      {children}
    </Tile>
  );
}

const Level = styled.div`
  ${({ theme }) => panel(theme)};
  padding: ${({ theme }) => theme.spacing(4)};
  text-align: start;
  p {
    margin: 0 0 ${({ theme }) => theme.spacing(2)};
    font-weight: 600;
  }
  progress + p {
    margin: ${({ theme }) => theme.spacing(2)} 0 0;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
    font-weight: 400;
  }
`;

// Each taught item's "Add to list" sits apart from the next row's.
const Taught = styled.ul`
  ${({ theme }) => panel(theme)};
  list-style: none;
  margin: 0;
  padding: 0 ${({ theme }) => theme.spacing(4)};
  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: ${({ theme }) => theme.spacing(3)};
    padding: ${({ theme }) => theme.spacing(2)} 0;
    text-align: start;
    & + li {
      border-top: 1px solid ${({ theme }) => theme.colors.border};
    }
    > span {
      font-size: 1.125rem;
    }
  }
`;

/**
 * FR-162: the level part of the lesson results screen, under its XP and accuracy: progress within
 * the course level, from the completion response. The lesson player (#31) shows it on its results step.
 */
export function LessonResults({
  totalXp,
  taught = [],
  lang,
}: {
  totalXp: number;
  /** FR-250: the items the lesson taught, each offered for a study list. */
  taught?: { key: string; term: string }[];
  lang?: string;
}) {
  const { t } = useTranslation();
  const { level, xpIntoLevel, xpForNextLevel } = levelProgress(totalXp);
  const next = level + 1;
  return (
    <section>
      <Level>
        <p>{t('results.level', { level })}</p>
        <progress
          aria-label={t('results.levelProgress', { next })}
          value={xpIntoLevel}
          max={xpForNextLevel}
        />
        <p>{t('results.toNextLevel', { into: xpIntoLevel, span: xpForNextLevel, next })}</p>
      </Level>
      {taught.length > 0 && (
        <>
          <h2>{t('studyLists.taught')}</h2>
          <Taught>
            {taught.map(({ key, term }) => (
              <li key={key}>
                <span lang={lang}>{term}</span> <AddToList itemKey={key} label={term} compact />
              </li>
            ))}
          </Taught>
        </>
      )}
    </section>
  );
}
