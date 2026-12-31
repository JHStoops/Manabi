import styled from '@emotion/styled';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { DictionaryEntry, DictionaryQuery } from '@manabi/core';
import { tapTarget } from '../../theme';
import { SpeakerButtons } from '../audio/SpeakerButton';
import { Button, Segmented } from '../../ui';
import { useDictionaryList } from './itemList';

// FR-263, FR-264: the words the dictionary has for a search or a character, with the switch
// between common words and all words (kept in the address as `words=all`, so a return restores it).

const PAGE = 30;

const Switch = styled(Segmented)`
  margin-bottom: ${({ theme }) => theme.spacing(4)};
`;

const Entries = styled.ul`
  && {
    display: block;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  > li > strong {
    font-size: 1.25rem;
  }
  > li {
    padding: ${({ theme }) => theme.spacing(4)} 0;
    border-bottom: 1px solid ${({ theme }) => theme.colors.border};
    overflow-wrap: anywhere;
  }
  a {
    ${({ theme }) => tapTarget(theme)};
    display: inline-flex;
    align-items: center;
  }
  p,
  ol {
    margin: ${({ theme }) => theme.spacing(1)} 0 0;
  }
  small {
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;

function Entry({
  entry,
  lang,
  backLabel,
}: {
  entry: DictionaryEntry;
  lang?: string;
  backLabel: string;
}) {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  const { item, written, reading, senses } = entry;
  const others = [...entry.spellings, ...entry.readings];
  return (
    <li>
      <strong lang={lang}>
        {/* FR-263: the word page's back link returns here, with this search. */}
        <Link
          to={
            item
              ? `/library/words/${encodeURIComponent(item.key)}`
              : `/library/dictionary/${encodeURIComponent(entry.sourceId)}`
          }
          state={{ back: { to: pathname + search, label: backLabel } }}
        >
          {written}
        </Link>
      </strong>{' '}
      {reading !== written && <span lang={lang}>{reading}</span>}{' '}
      {item && <small>{item.levelCode ?? t('dictionary.inCourse')}</small>}{' '}
      <SpeakerButtons
        reading={reading}
        what="word"
        owner={item ? { type: 'item', id: item.id } : { type: 'entry', id: entry.id }}
      />
      <ol>
        {senses.map((s, i) => (
          <li key={i}>
            {s.meanings.join('; ')}
            {s.partsOfSpeech.length > 0 && (
              <small> {t('library.partOfSpeech', { pos: s.partsOfSpeech.join(', ') })}</small>
            )}
          </li>
        ))}
      </ol>
      {others.length > 0 && (
        <p>
          <small>
            {t('dictionary.also')}{' '}
            <span lang={lang}>{new Intl.ListFormat(lang).format(others)}</span>
          </small>
        </p>
      )}
    </li>
  );
}

/**
 * `query` null shows only the switch: nothing has been searched yet. Needs a SpeechProvider
 * above it. `backLabel` names this page on the word pages it opens.
 */
export function DictionaryWords({
  query,
  lang,
  backLabel,
}: {
  query: Pick<DictionaryQuery, 'courseId' | 'q' | 'character'> | null;
  lang?: string;
  backLabel: string;
}) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const words: DictionaryQuery['words'] = params.get('words') === 'all' ? 'all' : 'common';
  const setWords = (choice: DictionaryQuery['words']) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (choice === 'all') next.set('words', 'all');
        else next.delete('words');
        return next;
      },
      { replace: true },
    );
  const { list, loadMore, retry } = useDictionaryList(query && { ...query, words, limit: PAGE });
  const searched = query !== null && list.generation > 0;
  const empty = searched && !list.loading && !list.problem && list.items.length === 0;
  return (
    <>
      <Switch role="group" aria-label={t('dictionary.show')}>
        {(['common', 'all'] as const).map((choice) => (
          <button
            key={choice}
            type="button"
            aria-pressed={words === choice}
            onClick={() => setWords(choice)}
          >
            {t(`dictionary.${choice}`)}
          </button>
        ))}
      </Switch>
      {searched && list.items.length > 0 && (
        <Entries>
          {list.items.map((entry) => (
            <Entry key={entry.id} entry={entry} lang={lang} backLabel={backLabel} />
          ))}
        </Entries>
      )}
      <div role="status">
        {empty && t(words === 'common' ? 'dictionary.noneCommon' : 'dictionary.none')}
        {searched && list.loading && t('app.loading')}
      </div>
      {empty && words === 'common' && (
        <Button type="button" variant="secondary" onClick={() => setWords('all')}>
          {t('dictionary.tryAll')}
        </Button>
      )}
      {searched && list.problem && (
        <p role="alert">
          {list.problem}{' '}
          <Button type="button" variant="secondary" onClick={retry}>
            {t('characters.retry')}
          </Button>
        </p>
      )}
      {searched && !list.loading && !list.problem && list.nextCursor !== null && (
        <Button type="button" variant="secondary" onClick={loadMore}>
          {t('dictionary.more')}
        </Button>
      )}
    </>
  );
}
