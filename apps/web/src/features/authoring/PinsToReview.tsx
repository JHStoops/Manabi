import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PinToReview } from '@manabi/core';
import { useApi } from '../../state/session';
import { apiErrorMessage } from '../auth/ui';
import { Section } from '../admin/ui';
import { Button, MixedText } from '../../ui';

// FR-229 (#305): report pins that moved to item-level answers but were kept, because an author
// also edited more than their accepted answers. An admin keeps each one or removes it.

/** The pins marked for review, with keep and remove. Renders nothing while there are none. */
export function PinsToReview() {
  const { t } = useTranslation();
  const api = useApi();
  const [pins, setPins] = useState<PinToReview[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);

  const load = () => api.GET('/api/v1/authoring/pins/review', {}).then((r) => setPins(r.items));

  useEffect(() => {
    load().catch((err: unknown) => setError(apiErrorMessage(t, err)));
  }, [api]);

  async function act(pin: PinToReview, action: 'keep' | 'remove') {
    if (busy || (action === 'remove' && !window.confirm(t('lessonEditor.confirmRemove')))) return;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const id = String(pin.id);
      if (action === 'keep') {
        await api.POST('/api/v1/authoring/pins/{id}/keep', { params: { path: { id } }, body: {} });
      } else if (pin.itemId !== null) {
        await api.DELETE('/api/v1/authoring/items/{id}/exercises/{exerciseId}', {
          params: { path: { id: String(pin.itemId), exerciseId: id } },
        });
      } else {
        await api.DELETE('/api/v1/authoring/exercises/{id}', { params: { path: { id } } });
      }
      await load();
      // The focused button goes with its pin; the heading keeps keyboard users in the list.
      headingRef.current?.focus();
      setMessage(t(`authoring.pinsToReview.${action === 'keep' ? 'kept' : 'removed'}`));
    } catch (err) {
      setError(apiErrorMessage(t, err));
    } finally {
      setBusy(false);
    }
  }

  if (pins.length === 0 && !message && !error) return null;
  return (
    <Section aria-labelledby="pins-to-review">
      <h2 id="pins-to-review" ref={headingRef} tabIndex={-1}>
        {t('authoring.pinsToReview.heading')}
      </h2>
      <p>{t('authoring.pinsToReview.hint')}</p>
      <p role="status">{message}</p>
      {error && <p role="alert">{error}</p>}
      <ul>
        {pins.map((pin) => {
          const prompt = typeof pin.payload.prompt === 'string' ? pin.payload.prompt : '';
          const where = pin.itemKey ?? pin.lessonTitle ?? '';
          const label = `${pin.type} ${prompt}`;
          const accept = Array.isArray(pin.payload.accept)
            ? (pin.payload.accept as { text?: unknown }[]).map((a) => String(a.text))
            : [];
          return (
            <li key={pin.id}>
              <p>
                <strong>{pin.type}</strong> {where}
              </p>
              {prompt && (
                <p>
                  <MixedText text={prompt} />
                </p>
              )}
              <p>
                {t('authoring.pinsToReview.acceptList')}{' '}
                <span>
                  <MixedText text={accept.join(', ')} />
                </span>
              </p>
              <p>{t(`authoring.pinsToReview.reasons.${pin.reason}`)}</p>
              {/* #286: a pin without its sentence never stands for a generated question again. */}
              {pin.reason !== 'no_sentence' && (
                <>
                  <Button
                    variant="secondary"
                    type="button"
                    aria-label={t('authoring.pinsToReview.keep', { label })}
                    aria-disabled={busy}
                    onClick={() => void act(pin, 'keep')}
                  >
                    {t('authoring.pinsToReview.keepShort')}
                  </Button>{' '}
                </>
              )}
              <Button
                variant="secondary"
                type="button"
                aria-label={t('authoring.pinsToReview.remove', { label })}
                aria-disabled={busy}
                onClick={() => void act(pin, 'remove')}
              >
                {t('authoring.pinsToReview.removeShort')}
              </Button>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
