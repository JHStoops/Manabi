import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import { levelProgress } from '@manabi/core';
import { AddToList } from '../library/AddToList';

// Each taught item's "Add to list" sits apart from the next row's.
const Taught = styled.ul`
  list-style: none;
  padding: 0;
  display: grid;
  gap: ${({ theme }) => theme.spacing(2)};
`;

/**
 * FR-160, FR-162: the XP part of the lesson results screen: XP earned and progress within the
 * course level, from the completion response. The lesson player (#31) shows it on its results step.
 */
export function LessonResults({
  xpEarned,
  totalXp,
  taught = [],
  lang,
}: {
  xpEarned: number;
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
      <p>{t('results.xpEarned', { count: xpEarned })}</p>
      <p>{t('results.level', { level })}</p>
      <progress
        aria-label={t('results.levelProgress', { next })}
        value={xpIntoLevel}
        max={xpForNextLevel}
      />
      <p>{t('results.toNextLevel', { into: xpIntoLevel, span: xpForNextLevel, next })}</p>
      {taught.length > 0 && (
        <>
          <h2>{t('studyLists.taught')}</h2>
          <Taught>
            {taught.map(({ key, term }) => (
              <li key={key}>
                <span lang={lang}>{term}</span> <AddToList itemKey={key} label={term} />
              </li>
            ))}
          </Taught>
        </>
      )}
    </section>
  );
}
