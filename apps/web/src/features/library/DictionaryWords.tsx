import { useState } from 'react';
import styled from '@emotion/styled';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { DictionaryEntry, DictionaryQuery } from '@manabi/core';
import { tapTarget } from '../../theme';
import { Button } from '../../ui';
import { useDictionaryList } from './itemList';

// FR-263, FR-264: the words the dictionary has for a search or a character, with the switch
// between common words and all words.

const PAGE = 30;

const Switch = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing(2)};
  margin-bottom: ${({ theme }) => theme.spacing(3)};
`;

const Entries = styled.ul`
  && {
    display: block;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  > li {
    padding: ${({ theme }) => theme.spacing(3)} 0;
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

function Entry({ entry, lang }: { entry: DictionaryEntry; lang?: string }) {
  const { t } = useTranslation();
  const { item, written, reading, senses } = entry;
  const others = [...entry.spellings, ...entry.readings];
  return (
    <li>
      <strong lang={lang}>
        {item ? (
          <Link to={`/library/words/${encodeURIComponent(item.key)}`}>{written}</Link>
        ) : (
          written
        )}
      </strong>{' '}
      {reading !== written && <span lang={lang}>{reading}</span>}{' '}
      <small>
        {item ? (item.levelCode ?? t('dictionary.inCourse')) : t('dictionary.notInCourse')}
      </small>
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
            {t('dictionary.also')} <span lang={lang}>{others.join('、')}</span>
          </small>
        </p>
      )}
    </li>
  );
}

/** `query` null shows only the switch: nothing has been searched yet. */
export function DictionaryWords({
  query,
  lang,
}: {
  query: Pick<DictionaryQuery, 'courseId' | 'q' | 'character'> | null;
  lang?: string;
}) {
  const { t } = useTranslation();
  const [words, setWords] = useState<DictionaryQuery['words']>('common');
  const { list, loadMore, retry } = useDictionaryList(query && { ...query, words, limit: PAGE });
  const searched = query !== null && list.generation > 0;
  const empty = searched && !list.loading && !list.problem && list.items.length === 0;
  return (
    <>
      <Switch role="group" aria-label={t('dictionary.show')}>
        {(['common', 'all'] as const).map((choice) => (
          <Button
            key={choice}
            type="button"
            variant={words === choice ? 'primary' : 'secondary'}
            aria-pressed={words === choice}
            onClick={() => setWords(choice)}
          >
            {t(`dictionary.${choice}`)}
          </Button>
        ))}
      </Switch>
      {searched && list.items.length > 0 && (
        <Entries>
          {list.items.map((entry) => (
            <Entry key={entry.id} entry={entry} lang={lang} />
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
