import { useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2 } from 'lucide-react';
import type { ReviewSummary } from '@manabi/core';
import { useApi } from '../../state/session';
import { panel, wash, well } from '../../theme';
import { Button } from '../../ui';
import { PageTitle } from '../../state/pageTitle';

const Columns = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing(4)};
  grid-template-columns: minmax(0, 1fr);
  @media (min-width: 900px) {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: ${({ theme }) => theme.spacing(5)};
  }
  > section {
    ${({ theme }) => panel(theme)};
    padding: ${({ theme }) => theme.spacing(5)};
  }
  h2 {
    margin: 0 0 ${({ theme }) => theme.spacing(4)};
  }
`;

const Due = styled.section`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  h2 {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 ${({ theme }) => theme.spacing(3)};
    margin-bottom: ${({ theme }) => theme.spacing(2)};
    strong {
      font-size: 4rem;
      font-weight: 700;
      line-height: 1;
      letter-spacing: -0.03em;
      font-variant-numeric: tabular-nums;
    }
    svg {
      align-self: center;
      color: ${({ theme }) => theme.colors.correct};
    }
  }
  p {
    margin: 0 0 ${({ theme }) => theme.spacing(5)};
    color: ${({ theme }) => theme.colors.textMuted};
  }
  a {
    width: 100%;
    min-height: 52px;
    margin-top: auto;
    font-size: 1.0625rem;
  }
`;

const Bars = styled.ul`
  display: flex;
  align-items: flex-end;
  gap: ${({ theme }) => theme.spacing(2)};
  height: 200px;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const Day = styled.li`
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(1)};
  height: 100%;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizes.small};
  > span:first-of-type {
    color: ${({ theme }) => theme.colors.text};
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  div {
    flex: 0 1 auto;
    width: 100%;
    max-width: 44px;
    min-height: 4px;
    border-radius: 8px;
    background: ${({ theme }) => wash(theme, theme.colors.primary, 45)};
    &[data-empty='true'] {
      background: ${({ theme }) => well(theme)};
    }
  }
  /* Today, the one that can be acted on, is the solid bar. */
  &:first-of-type div:not([data-empty='true']) {
    background: ${({ theme }) => theme.colors.primary};
  }
`;

const Start = Button.withComponent(Link);

/** FR-113: items due now, a way into the session (FR-115: while the daily cap allows), and a 7-day forecast. */
export default function ReviewPage() {
  const { t } = useTranslation();
  const api = useApi();
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    api.GET('/api/v1/reviews/summary').then(
      (loaded) => current && setSummary(loaded),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [api]);

  if (failed) return <p role="alert">{t('review.loadFailed')}</p>;
  if (!summary) return <p>{t('app.loading')}</p>;
  const max = Math.max(1, ...summary.forecast.map((day) => day.count));
  return (
    <>
      <PageTitle title={t('area.review')} />
      <h1>{t('area.review')}</h1>
      <Columns>
        <Due aria-labelledby="due-now">
          {summary.dueNow === 0 ? (
            <>
              <h2 id="due-now">
                <CheckCircle2 size={28} aria-hidden="true" /> {t('review.nothingDue')}
              </h2>
              <p>{t('review.nothingDueText')}</p>
            </>
          ) : (
            <>
              <h2 id="due-now">
                <strong>{summary.dueNow}</strong> {t('review.dueNow', { count: summary.dueNow })}
              </h2>
              {summary.reviewsLeftToday === 0 ? (
                <p>{t('review.capReached')}</p>
              ) : (
                <>
                  <p>{t('review.about')}</p>
                  <Start to="/review/session">{t('review.start')}</Start>
                </>
              )}
            </>
          )}
        </Due>
        <section aria-labelledby="forecast">
          <h2 id="forecast">{t('review.forecast')}</h2>
          {/* NFR-31: each bar carries its count as text. */}
          <Bars>
            {summary.forecast.map(({ date, count }) => (
              <Day
                key={date}
                aria-label={t('review.forecastDay', {
                  date: new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
                    weekday: 'short',
                  }),
                  count,
                })}
              >
                <span>{count}</span>
                <div data-empty={count === 0} style={{ height: `${(100 * count) / max}%` }} />
                <span aria-hidden="true">
                  {new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short' })}
                </span>
              </Day>
            ))}
          </Bars>
        </section>
      </Columns>
    </>
  );
}
