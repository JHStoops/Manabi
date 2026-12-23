import { useState, useRef } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { AuthoringItemSummary, Item, LanguagePlugin } from '@manabi/core';
import { useApi } from '../../state/session';
import { apiErrorMessage } from '../auth/ui';
import { Form } from '../admin/ui';
import { Button, MixedText, StatusLine } from '../../ui';

// Product Spec section 11: choose the lesson's new items, or its refresher items (#270). Search
// the course's items by key, add them, and order or remove the chosen ones; `onChange` gets the
// new ids in order.

export function ItemPicker(props: {
  courseId: number;
  items: Item[];
  plugin: LanguagePlugin | undefined;
  sectionLevel: string;
  onChange: (itemIds: number[]) => void;
  /** A save is in flight: moves and removes wait, so none is computed from stale state. */
  busy?: boolean;
  /** #270: the picker for refresher items instead of new items. */
  refreshers?: boolean;
}) {
  const { t } = useTranslation();
  const api = useApi();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<AuthoringItemSummary[] | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [message, setMessage] = useState('');
  const ids = props.items.map((i) => i.id);
  // The plugin's term for an item, with its key; just the key for a plugin the app lacks.
  const name = (item: Item) => {
    const term = props.plugin?.teachingCard(item, props.sectionLevel).term;
    return term ? `${term} (${item.key})` : item.key;
  };

  async function search(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    try {
      const result = await api.GET('/api/v1/authoring/items', {
        params: { query: { course: String(props.courseId), q } },
      });
      setFound(result.items);
    } catch (err) {
      setMessage(apiErrorMessage(t, err));
    }
  }

  // The buttons are aria-disabled rather than disabled, so the pressed one keeps the focus.
  const move = (from: number, to: number) => {
    if (props.busy) return;
    const next = [...ids];
    next.splice(to, 0, ...next.splice(from, 1));
    props.onChange(next);
  };

  const headingId = props.refreshers ? 'lesson-refreshers' : 'lesson-items';
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} ref={heading} tabIndex={-1}>
        {t(props.refreshers ? 'lessonEditor.refreshers' : 'lessonEditor.items')}
      </h2>
      {props.refreshers && <p>{t('lessonEditor.refreshersHint')}</p>}
      {props.items.length === 0 ? (
        <p>{t(props.refreshers ? 'lessonEditor.noRefreshers' : 'lessonEditor.noItems')}</p>
      ) : (
        <ol>
          {props.items.map((item, i) => (
            <li key={item.id}>
              <MixedText text={name(item)} />{' '}
              <Button
                variant="secondary"
                aria-label={t('authoring.moveUp', { title: item.key })}
                aria-disabled={i === 0 || props.busy}
                onClick={() => i > 0 && move(i, i - 1)}
              >
                {t('authoring.up')}
              </Button>
              <Button
                variant="secondary"
                aria-label={t('authoring.moveDown', { title: item.key })}
                aria-disabled={i === ids.length - 1 || props.busy}
                onClick={() => i < ids.length - 1 && move(i, i + 1)}
              >
                {t('authoring.down')}
              </Button>
              <Button
                variant="secondary"
                aria-label={t('lessonEditor.removeEntry', { label: item.key })}
                aria-disabled={props.busy}
                onClick={() => {
                  if (props.busy) return;
                  props.onChange(ids.filter((id) => id !== item.id));
                  // The button goes with its item.
                  heading.current?.focus();
                }}
              >
                {t('lessonEditor.remove')}
              </Button>
            </li>
          ))}
        </ol>
      )}
      <Form role="search" aria-labelledby={headingId} onSubmit={search}>
        <label>
          {t('lessonEditor.searchItems')}
          <input value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <Button variant="secondary" type="submit">
          {t('lessonEditor.search')}
        </Button>
      </Form>
      {message && <p role="alert">{message}</p>}
      <StatusLine>{found?.length === 0 && t('lessonEditor.noResults')}</StatusLine>
      {found && found.length > 0 && (
        <ul aria-label={t('lessonEditor.searchResults')}>
          {found.map((item) => (
            <li key={item.id}>
              <MixedText text={item.key} />{' '}
              <Button
                variant="secondary"
                aria-label={t('lessonEditor.addItem', { key: item.key })}
                aria-disabled={ids.includes(item.id)}
                onClick={() => !ids.includes(item.id) && props.onChange([...ids, item.id])}
              >
                {t('lessonEditor.add')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
