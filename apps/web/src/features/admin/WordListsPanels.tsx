import { useCallback, useEffect, useState, useRef } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { SUPPLEMENTARY_PAGE_SIZE } from '@manabi/core';
import type { BlockedWord, SupplementaryWord } from '@manabi/core';
import { useApi } from '../../state/session';
import { Form, Section, scrollable } from './ui';
import { Button, Table, MixedText } from '../../ui';
import { apiErrorMessage } from '../auth/ui';

/** FR-234: the supplementary common words per level; add, edit, remove, filter by level. */
export function SupplementaryWordsPanel() {
  const { t } = useTranslation();
  const api = useApi();
  const [words, setWords] = useState<SupplementaryWord[]>([]);
  const [levels, setLevels] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const heading = useRef<HTMLHeadingElement>(null);
  const [message, setMessage] = useState('');
  const [filter, setFilter] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [course, setCourse] = useState('');
  const [level, setLevel] = useState('');
  const [written, setWritten] = useState('');
  const [reading, setReading] = useState('');
  const [note, setNote] = useState('');

  const fail = useCallback((err: unknown) => setMessage(apiErrorMessage(t, err)), [t]);
  const load = useCallback(
    (stale?: { current: boolean }) =>
      api
        .GET('/api/v1/authoring/word-lists/supplementary-words', {
          params: { query: { page, ...(filter ? { level: filter } : {}) } },
        })
        .then((b) => {
          // An older page's answer that lands after a newer request is dropped.
          if (stale?.current) return;
          // The last word of the page was removed: step back (the page change reloads).
          if (b.words.length === 0 && page > 1) return setPage(page - 1);
          // #391: the filtered level has no words left: back to all levels.
          if (filter && !b.levels.includes(filter)) return setFilter('');
          setWords(b.words);
          setTotal(b.total);
          setLevels(b.levels);
        }, fail),
    [api, fail, page, filter],
  );
  useEffect(() => {
    const stale = { current: false };
    void load(stale);
    return () => {
      stale.current = true;
    };
  }, [load]);

  // WCAG 2.4.3: Edit opens the form above the table, so the focus goes there.
  const firstField = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing !== null) firstField.current?.focus();
  }, [editing]);

  const pages = Math.max(1, Math.ceil(total / SUPPLEMENTARY_PAGE_SIZE));

  function reset() {
    setEditing(null);
    setWritten('');
    setReading('');
    setNote('');
  }

  function startEdit(word: SupplementaryWord) {
    setEditing(word.id);
    setCourse(word.course);
    setLevel(word.level);
    setWritten(word.written);
    setReading(word.reading);
    setNote(word.note ?? '');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    try {
      if (editing === null) {
        await api.POST('/api/v1/authoring/word-lists/supplementary-words', {
          body: { course, level, written, reading, ...(note ? { note } : {}) },
        });
      } else {
        await api.PATCH('/api/v1/authoring/word-lists/supplementary-words/{id}', {
          params: { path: { id: String(editing) } },
          body: { level, written, reading, note: note || null },
        });
      }
      if (editing !== null) heading.current?.focus();
      reset();
      await load();
    } catch (err) {
      fail(err);
    }
  }

  async function remove(word: SupplementaryWord) {
    if (
      !window.confirm(
        t('app.confirmAction', { action: t('admin.wordLists.remove'), name: word.written }),
      )
    )
      return;
    setMessage('');
    try {
      await api.DELETE('/api/v1/authoring/word-lists/supplementary-words/{id}', {
        params: { path: { id: String(word.id) } },
      });
      if (editing === word.id) reset();
      await load();
      heading.current?.focus();
    } catch (err) {
      fail(err);
    }
  }

  return (
    <Section aria-labelledby="admin-supplementary" {...scrollable}>
      <h2 id="admin-supplementary" ref={heading} tabIndex={-1}>
        {t('admin.wordLists.supplementaryTitle')}
      </h2>
      <p>{t('admin.wordLists.saveNote')}</p>
      <Form onSubmit={submit}>
        <label>
          {t('admin.wordLists.courseKey')}
          <input
            required
            disabled={editing !== null}
            value={course}
            onChange={(e) => setCourse(e.target.value)}
          />
        </label>
        <label>
          {t('admin.wordLists.level')}
          <input
            ref={firstField}
            required
            value={level}
            onChange={(e) => setLevel(e.target.value)}
          />
        </label>
        <label>
          {t('admin.wordLists.written')}
          <input required value={written} onChange={(e) => setWritten(e.target.value)} />
        </label>
        <label>
          {t('admin.wordLists.reading')}
          <input required value={reading} onChange={(e) => setReading(e.target.value)} />
        </label>
        <label>
          {t('admin.wordLists.note')}
          <input value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <Button variant="secondary" type="submit">
          {editing === null ? t('admin.wordLists.add') : t('admin.wordLists.save')}
        </Button>
        {editing !== null && (
          <Button
            variant="secondary"
            type="button"
            onClick={() => {
              reset();
              heading.current?.focus();
            }}
          >
            {t('admin.wordLists.cancel')}
          </Button>
        )}
      </Form>
      {message && <p role="alert">{message}</p>}
      <label>
        {t('admin.wordLists.level')}{' '}
        <select
          value={levels.includes(filter) ? filter : ''}
          onChange={(e) => {
            setFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">{t('admin.wordLists.allLevels')}</option>
          {levels.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </label>
      {words.length === 0 ? (
        <p>{t('admin.wordLists.noSupplementary')}</p>
      ) : (
        <Table>
          <thead>
            <tr>
              <th>{t('admin.wordLists.courseKey')}</th>
              <th>{t('admin.wordLists.level')}</th>
              <th>{t('admin.wordLists.written')}</th>
              <th>{t('admin.wordLists.reading')}</th>
              <th>{t('admin.wordLists.note')}</th>
              <th>{t('admin.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {words.map((w) => (
              <tr key={w.id}>
                <td>{w.course}</td>
                <td>{w.level}</td>
                <td>
                  <MixedText text={w.written} />
                </td>
                <td>
                  <MixedText text={w.reading} />
                </td>
                <td>{w.note ?? ''}</td>
                <td>
                  <Button
                    variant="secondary"
                    aria-label={t('admin.wordLists.editWord', { word: w.written })}
                    onClick={() => startEdit(w)}
                  >
                    {t('admin.wordLists.edit')}
                  </Button>{' '}
                  <Button
                    variant="secondary"
                    aria-label={t('admin.wordLists.removeWord', { word: w.written })}
                    onClick={() => void remove(w)}
                  >
                    {t('admin.wordLists.remove')}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {pages > 1 && (
        <nav aria-label={t('admin.wordLists.pages')}>
          <Button
            variant="secondary"
            aria-disabled={page <= 1}
            onClick={() => page > 1 && setPage(page - 1)}
          >
            {t('admin.wordLists.previous')}
          </Button>{' '}
          <span role="status">{t('admin.wordLists.pageOf', { page, pages })}</span>{' '}
          <Button
            variant="secondary"
            aria-disabled={page >= pages}
            onClick={() => page < pages && setPage(page + 1)}
          >
            {t('admin.wordLists.next')}
          </Button>
        </nav>
      )}
    </Section>
  );
}

/** FR-237: the blocklist per language; add and remove. */
export function BlockedWordsPanel() {
  const { t } = useTranslation();
  const api = useApi();
  const [words, setWords] = useState<BlockedWord[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const [message, setMessage] = useState('');
  const [lang, setLang] = useState('');
  const [word, setWord] = useState('');

  const fail = useCallback((err: unknown) => setMessage(apiErrorMessage(t, err)), [t]);
  const load = useCallback(
    () =>
      api.GET('/api/v1/authoring/word-lists/blocked-words').then((b) => setWords(b.words), fail),
    [api, fail],
  );
  useEffect(() => void load(), [load]);

  async function add(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    try {
      await api.POST('/api/v1/authoring/word-lists/blocked-words', { body: { lang, word } });
      setWord('');
      await load();
    } catch (err) {
      fail(err);
    }
  }

  async function remove(w: BlockedWord) {
    if (
      !window.confirm(t('app.confirmAction', { action: t('admin.wordLists.remove'), name: w.word }))
    )
      return;
    setMessage('');
    try {
      await api.DELETE('/api/v1/authoring/word-lists/blocked-words/{id}', {
        params: { path: { id: String(w.id) } },
      });
      await load();
      heading.current?.focus();
    } catch (err) {
      fail(err);
    }
  }

  return (
    <Section aria-labelledby="admin-blocked" {...scrollable}>
      <h2 id="admin-blocked" ref={heading} tabIndex={-1}>
        {t('admin.wordLists.blockedTitle')}
      </h2>
      <Form onSubmit={add}>
        <label>
          {t('admin.wordLists.lang')}
          <input required value={lang} onChange={(e) => setLang(e.target.value)} />
        </label>
        <label>
          {t('admin.wordLists.word')}
          <input required value={word} onChange={(e) => setWord(e.target.value)} />
        </label>
        <Button variant="secondary" type="submit">
          {t('admin.wordLists.block')}
        </Button>
      </Form>
      {message && <p role="alert">{message}</p>}
      {words.length === 0 ? (
        <p>{t('admin.wordLists.noBlocked')}</p>
      ) : (
        <Table>
          <thead>
            <tr>
              <th>{t('admin.wordLists.lang')}</th>
              <th>{t('admin.wordLists.word')}</th>
              <th>{t('admin.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {words.map((w) => (
              <tr key={w.id}>
                <td>{w.lang}</td>
                <td lang={w.lang}>{w.word}</td>
                <td>
                  <Button
                    variant="secondary"
                    aria-label={t('admin.wordLists.unblockWord', { word: w.word })}
                    onClick={() => void remove(w)}
                  >
                    {t('admin.wordLists.remove')}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Section>
  );
}
