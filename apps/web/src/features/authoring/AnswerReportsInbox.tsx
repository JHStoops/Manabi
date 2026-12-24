import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AcceptScope, AnswerReport } from '@manabi/core';
import { useApi } from '../../state/session';
import { apiErrorMessage } from '../auth/ui';
import { Section } from '../admin/ui';
import { Button, MixedText } from '../../ui';

// FR-229, Product Spec section 11: the answer reports inbox. Open reports, oldest first; accept
// adds the reported answer to the exercise's accept list (pinning a generated exercise first) or,
// for a question about the item alone, to the item (#303); dismiss closes the report and leaves
// the exercise as it is. A sentence-based question defaults to that sentence and can be widened.

/** The accept list an author would extend: the stored exercise's, else the reported copy's. */
function acceptList(report: AnswerReport): string[] {
  if (report.currentAccept) return report.currentAccept;
  const accept = report.exercisePayload.accept;
  return Array.isArray(accept)
    ? accept.flatMap((a) => (typeof a?.text === 'string' ? [a.text as string] : []))
    : [];
}

export function AnswerReportsInbox() {
  const { t } = useTranslation();
  const api = useApi();
  const [reports, setReports] = useState<AnswerReport[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [chosen, setChosen] = useState<Record<number, AcceptScope>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  async function load(cursor?: string) {
    if (loading) return;
    setLoading(true);
    try {
      const page = await api.GET('/api/v1/authoring/reports', {
        params: { query: cursor ? { status: 'open', cursor } : { status: 'open' } },
      });
      setReports((shown) => [...(cursor ? (shown ?? []) : []), ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (err) {
      setError(apiErrorMessage(t, err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [api]);

  async function resolve(report: AnswerReport, action: 'accept' | 'dismiss') {
    if (busy !== null) return;
    setBusy(report.id);
    setMessage('');
    setError('');
    const scope = chosen[report.id] ?? report.acceptScopes[0]!;
    try {
      const params = { path: { id: String(report.id) } };
      await (action === 'accept'
        ? api.POST('/api/v1/authoring/reports/{id}/accept', { params, body: { scope } })
        : api.POST('/api/v1/authoring/reports/{id}/dismiss', { params, body: {} }));
      setReports((shown) => shown?.filter((r) => r.id !== report.id) ?? null);
      // The focused button goes with its report; the heading keeps keyboard users in the inbox.
      headingRef.current?.focus();
      const done =
        action === 'dismiss' ? 'dismissed' : scope === 'item' ? 'acceptedForItem' : 'accepted';
      setMessage(t(`authoring.reports.${done}`, { answer: report.givenAnswer }));
    } catch (err) {
      setError(apiErrorMessage(t, err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Section aria-labelledby="answer-reports">
      <h1 id="answer-reports" ref={headingRef} tabIndex={-1}>
        {t('authoring.reports.heading')}
      </h1>
      {/* One live region, there from the start, so each outcome is announced. */}
      <p role="status">{message}</p>
      {error && <p role="alert">{error}</p>}
      {reports?.length === 0 && !nextCursor && <p>{t('authoring.reports.none')}</p>}
      {reports && reports.length > 0 && (
        <ul>
          {reports.map((report) => {
            const prompt = report.exercisePayload.prompt;
            const scope = chosen[report.id] ?? report.acceptScopes[0];
            return (
              <li key={report.id}>
                <p>
                  {t('authoring.reports.summary', {
                    course: report.courseTitle,
                    type: report.exerciseType,
                    reporter: report.reporter ?? t('authoring.reports.deletedReporter'),
                  })}
                </p>
                {typeof prompt === 'string' && (
                  <p>
                    <MixedText text={prompt} />
                  </p>
                )}
                <p>
                  {t('authoring.reports.answer')}{' '}
                  <strong>
                    <MixedText text={report.givenAnswer} />
                  </strong>
                </p>
                <p>
                  {t('authoring.reports.acceptList')}{' '}
                  <span>
                    <MixedText text={acceptList(report).join(', ')} />
                  </span>
                </p>
                {report.acceptScopes.length > 1 ? (
                  <fieldset>
                    <legend>{t('authoring.reports.scope')}</legend>
                    {report.acceptScopes.map((option) => (
                      <label key={option}>
                        <input
                          type="radio"
                          name={`scope-${report.id}`}
                          checked={scope === option}
                          onChange={() => setChosen((c) => ({ ...c, [report.id]: option }))}
                        />
                        {t(`authoring.reports.scopes.${option}`)}
                      </label>
                    ))}
                  </fieldset>
                ) : scope === 'item' ? (
                  <p>{t('authoring.reports.forItem')}</p>
                ) : (
                  report.exerciseId === null && <p>{t('authoring.reports.generated')}</p>
                )}
                <Button
                  variant="secondary"
                  type="button"
                  aria-label={t('authoring.reports.accept', { answer: report.givenAnswer })}
                  aria-disabled={busy !== null}
                  onClick={() => void resolve(report, 'accept')}
                >
                  {t('authoring.reports.acceptShort')}
                </Button>{' '}
                <Button
                  variant="secondary"
                  type="button"
                  aria-label={t('authoring.reports.dismiss', { answer: report.givenAnswer })}
                  aria-disabled={busy !== null}
                  onClick={() => void resolve(report, 'dismiss')}
                >
                  {t('authoring.reports.dismissShort')}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {nextCursor && (
        <Button
          variant="secondary"
          type="button"
          aria-disabled={loading}
          onClick={() => void load(nextCursor)}
        >
          {t('authoring.reports.more')}
        </Button>
      )}
    </Section>
  );
}
