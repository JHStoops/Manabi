import { Actions, Chips, Header, ItemPage } from './layout';
import { useContext, useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { LibraryItemDetail } from '@manabi/core';
import { SpeakerButtons } from '../audio/SpeakerButton';
import { SpeechProvider } from '../audio/speech';
import { apiErrorMessage } from '../auth/ui';
import { AnnotatedText } from '../text/AnnotatedText';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { AddToList } from './AddToList';
import { BackLink } from './BackLink';
import { LIBRARY_SECTION, cardItem } from './cardItem';
import { ItemProgressButtons } from './ItemProgressButtons';
import { NoteBlock } from './NoteBlock';
import { SentenceCredit } from './SentenceCredit';
import { PracticeLink } from './PracticeLink';
import { useApi } from '../../state/session';
import { PageTitle } from '../../state/pageTitle';

// FR-100: reading, meanings, part of speech, audio, an example sentence and links to the
// word's kanji, plus the learner's stage (FR-102). Rules: Product Spec section 8.
const Reading = styled.span`
  font-size: 1.25rem;
`;

const Example = styled.p`
  margin: 0 0 ${({ theme }) => theme.spacing(3)};
  font-size: 1.375rem;
`;

const Senses = styled.ol`
  margin: 0;
  padding-left: 1.5rem;
  li + li {
    margin-top: ${({ theme }) => theme.spacing(2)};
  }
  small {
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;

export default function WordPage() {
  const { t } = useTranslation();
  const api = useApi();
  const plugin = useContext(ActivePluginContext);
  const pluginStatus = useContext(ActivePluginStatusContext);
  const { key = '' } = useParams();
  const [item, setItem] = useState<LibraryItemDetail | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setItem(null);
    setProblem(null);
    api.GET('/api/v1/items/{key}', { params: { path: { key } } }).then(
      (found) => current && setItem(found),
      (err) => current && setProblem(apiErrorMessage(t, err)),
    );
    return () => {
      current = false;
    };
  }, [api, key, t]);

  if (problem) return <p role="alert">{problem}</p>;
  // The page needs the course plugin (its voice and reading annotations); without one it says so.
  if (plugin === null && pluginStatus === 'none') return <p>{t('library.wordUnavailable')}</p>;
  if (plugin === null && pluginStatus === 'error')
    return <p role="alert">{t('app.courseLoadFailed')}</p>;
  if (!item || !plugin) return <p>{t('app.loading')}</p>;
  // A key of another item type (a stale link) has no word data to show.
  if (item.type !== 'word') return <p role="alert">{t('library.notAWord')}</p>;

  // The plugin reads the word (FR-100, #368): its term, reading, meanings and, where the
  // language has them, senses with parts of speech.
  const card = plugin.teachingCard(cardItem(item), LIBRARY_SECTION);
  const kanji = item.links.filter((l) => l.direction === 'outgoing' && l.item.type === 'kanji');
  const sentence = item.sentences[0];

  return (
    <SpeechProvider locale={plugin.ttsVoice.locale}>
      <ItemPage>
        <BackLink to="/library/words">{t('words.title')}</BackLink>
        <Header>
          <div>
            <PageTitle title={card.term} />
            <h1>
              {/* FR-093 (owner decision on #76): a headword is tappable as its item. */}
              <AnnotatedText
                plugin={plugin}
                tiles={[
                  { surface: card.term, base: card.term, reading: card.term, itemId: item.id },
                ]}
              />
            </h1>
            {card.reading && <Reading lang={plugin.code}>{card.reading}</Reading>}
            <p>
              {item.stage !== null
                ? t('library.stage', { stage: item.stage })
                : t('library.notStarted')}
            </p>
          </div>
          <SpeakerButtons reading={card.spoken} what="word" owner={{ type: 'item', id: item.id }} />
        </Header>
        <Actions>
          {item.taught && <PracticeLink itemKey={item.key} />}
          <AddToList itemKey={item.key} />
          <ItemProgressButtons item={item} onChange={setItem} />
        </Actions>
        {(card.senses || card.meaning) && (
          <section aria-labelledby="word-meanings">
            <h2 id="word-meanings">{t('library.meanings')}</h2>
            {card.senses ? (
              <Senses>
                {card.senses.map((s, i) => (
                  <li key={i}>
                    {s.meanings.join('; ')}
                    {s.partsOfSpeech.length > 0 && (
                      <small>
                        {' '}
                        {t('library.partOfSpeech', { pos: s.partsOfSpeech.join(', ') })}
                      </small>
                    )}
                  </li>
                ))}
              </Senses>
            ) : (
              <p>{card.meaning}</p>
            )}
          </section>
        )}
        {sentence && (
          <section aria-labelledby="word-example">
            <h2 id="word-example">{t('library.example')}</h2>
            <Example>
              <AnnotatedText plugin={plugin} tiles={sentence.tokens} text={sentence.text} />
            </Example>
            <SpeakerButtons
              reading={plugin.readingOf(sentence.tokens)}
              what="example"
              owner={{ type: 'sentence', id: sentence.id }}
            />
            <SentenceCredit credit={sentence.credit} side="sentence" />
            <p>{sentence.translation}</p>
            <SentenceCredit credit={sentence.credit} side="translation" />
          </section>
        )}
        {kanji.length > 0 && (
          <section aria-labelledby="word-kanji">
            <h2 id="word-kanji">{t('library.kanji')}</h2>
            <Chips>
              {kanji.map(({ item: k }) => (
                <li key={k.key}>
                  <Link to={`/library/kanji/${encodeURIComponent(k.key)}`} lang={plugin.code}>
                    {String(k.data.character)}
                  </Link>
                </li>
              ))}
            </Chips>
          </section>
        )}
        <NoteBlock key={item.key} itemKey={item.key} note={item.note} />
      </ItemPage>
    </SpeechProvider>
  );
}
