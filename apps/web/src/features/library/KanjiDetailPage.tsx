import { Actions, Chips, Glyph, Header, ItemPage, Lines, Split, WordLine } from './layout';
import { useContext, useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { LibraryItem, LibraryItemDetail } from '@manabi/core';
import { useApi, useSettings } from '../../state/session';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { SpeakerButtons } from '../audio/SpeakerButton';
import { SpeechProvider } from '../audio/speech';
import { apiErrorMessage } from '../auth/ui';
import { Button } from '../../ui';
import { StrokeCanvas } from '../strokes/StrokeCanvas';
import { AddToList } from './AddToList';
import { BackLink } from './BackLink';
import { listedWord } from './cardItem';
import { DictionaryWords } from './DictionaryWords';
import { ItemProgressButtons } from './ItemProgressButtons';
import { NoteBlock } from './NoteBlock';
import { PracticeLink } from './PracticeLink';
import { SentenceCredit } from './SentenceCredit';
import { AnnotatedText } from '../text/AnnotatedText';
import { PageTitle } from '../../state/pageTitle';

// FR-070, FR-071, FR-241, Product Spec section 5 (Kanji detail page): one kanji from GET /items/:key.
// The My note block is not part of FR-070 and comes with its own issue.

const Page = styled(ItemPage)`
  max-width: none;
`;

const DrawToggle = styled(Button)`
  width: 100%;
  margin-top: ${({ theme }) => theme.spacing(3)};
`;

const Okurigana = styled.span`
  color: ${({ theme }) => theme.colors.textMuted};
`;

// NFR-31: the first-taught reading is marked by weight and an accessible label, not color alone.
const Readings = styled.ul`
  && {
    display: flex;
    flex-wrap: wrap;
    gap: ${({ theme }) => theme.spacing(1)} ${({ theme }) => theme.spacing(4)};
    & + h3 {
      margin-top: ${({ theme }) => theme.spacing(3)};
    }
  }
`;

const Reading = styled.li`
  font-size: 1.125rem;
  &[data-first='true'] {
    font-weight: bold;
  }
`;

type Kanji = {
  character: string;
  meanings: string[];
  onReadings: string[];
  kunReadings: string[];
  strokeCount: number;
  components: string[];
};

// The imported data is authoritative; the page only reads the fields it shows.
/** The item's data as stored: a pack may leave out a list that is empty. */
const kanjiOf = (item: LibraryItem): Kanji => ({
  onReadings: [],
  kunReadings: [],
  components: [],
  ...(item.data as unknown as Omit<Kanji, 'onReadings' | 'kunReadings' | 'components'>),
});

/** KANJIDIC2 marks okurigana with '.': た.べる is た then べる. */
function ReadingText({ value }: { value: string }) {
  const [stem, okurigana] = value.split('.');
  return (
    <>
      {stem}
      {okurigana !== undefined && <Okurigana>{okurigana}</Okurigana>}
    </>
  );
}

export default function KanjiDetailPage() {
  const { key = '' } = useParams();
  const { t, i18n } = useTranslation();
  const api = useApi();
  const { activeCourseId } = useSettings();
  const plugin = useContext(ActivePluginContext);
  const pluginStatus = useContext(ActivePluginStatusContext);
  const [item, setItem] = useState<LibraryItemDetail | null>(null);
  const [problem, setProblem] = useState('');
  const [practice, setPractice] = useState(false);

  useEffect(() => {
    let current = true;
    setItem(null);
    setProblem('');
    setPractice(false);
    api.GET('/api/v1/items/{key}', { params: { path: { key } } }).then(
      (found) => current && setItem(found),
      (error) => current && setProblem(apiErrorMessage(t, error)),
    );
    return () => {
      current = false;
    };
  }, [api, key, t]);

  if (problem) return <p role="alert">{problem}</p>;
  // FR-241: no plugin at all (no course, unknown plugin, courses failed) means character study is off.
  if (plugin === null && pluginStatus === 'none') return <p>{t('characters.unavailable')}</p>;
  if (plugin === null && pluginStatus === 'error')
    return <p role="alert">{t('app.courseLoadFailed')}</p>;
  if (plugin === null || !item) return <p>{t('app.loading')}</p>;
  // FR-241: character study features only for a plugin that enables them.
  if (!plugin.features.characterStudy) return <p>{t('characters.unavailable')}</p>;
  if (item.type !== 'kanji') return <p role="alert">{t('library.notKanji')}</p>;

  const kanji = kanjiOf(item);
  const stage = (it: LibraryItem) =>
    it.stage === null ? t('library.notStarted') : t('library.stage', { stage: it.stage });
  const linked = (kind: string, direction: string) =>
    item.links.filter((l) => l.kind === kind && l.direction === direction).map((l) => l.item);
  const components = linked('component', 'outgoing');
  const linkedChars = new Set(components.map((c) => kanjiOf(c).character));
  // Words the learner has started come first (Product Spec section 5).
  const words = linked('contains', 'incoming').sort(
    (a, b) => Number(b.stage !== null) - Number(a.stage !== null),
  );
  // shortcut: the first listed reading stands in for the one taught first, until lessons record it.
  const [firstReading] = [...kanji.onReadings, ...kanji.kunReadings];
  const readings = (label: string, list: string[]) =>
    list.length > 0 && (
      <>
        <h3>{label}</h3>
        <Readings>
          {list.map((r) => (
            <Reading key={r} lang={plugin.code} data-first={r === firstReading}>
              <ReadingText value={r} />
              {r === firstReading && (
                <span lang={i18n.language}>{` (${t('library.firstTaught')})`}</span>
              )}
            </Reading>
          ))}
        </Readings>
      </>
    );

  return (
    <Page>
      <BackLink to="/library/kanji">{t('characters.title.kanji')}</BackLink>
      <Header>
        <Glyph lang={plugin.code}>{kanji.character}</Glyph>
        <div>
          <PageTitle title={`${kanji.character} ${kanji.meanings[0]}`} />
          <h1>{kanji.meanings[0]}</h1>
          <p>
            {[item.levelCode, t('library.strokeCount', { count: kanji.strokeCount }), stage(item)]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </Header>
      <Actions>
        {item.taught && <PracticeLink itemKey={item.key} />}
        <AddToList itemKey={item.key} />
        <ItemProgressButtons item={item} onChange={setItem} />
      </Actions>

      <Split>
        <div>
          <section aria-labelledby="k-strokes">
            <h2 id="k-strokes">{t('library.strokeOrder')}</h2>
            <StrokeCanvas
              itemKey={item.key}
              character={kanji.character}
              mode={practice ? 'trace' : 'animate'}
            />
            <DrawToggle variant="secondary" type="button" onClick={() => setPractice(!practice)}>
              {t(practice ? 'library.watchAnimation' : 'library.practiceDrawing')}
            </DrawToggle>
          </section>

          <section aria-labelledby="k-meanings">
            <h2 id="k-meanings">{t('library.meanings')}</h2>
            <p>{kanji.meanings.join(', ')}</p>
          </section>

          <section aria-labelledby="k-readings">
            <h2 id="k-readings">{t('library.readings')}</h2>
            {readings(t('library.on'), kanji.onReadings)}
            {readings(t('library.kun'), kanji.kunReadings)}
          </section>

          {(components.length > 0 || kanji.components.length > 0) && (
            <section aria-labelledby="k-components">
              <h2 id="k-components">{t('library.components')}</h2>
              <Chips>
                {/* The importer lists the radical first (kanjidic2.ts); parts that are course kanji link. */}
                {[...new Set([...kanji.components, ...linkedChars])].map((c, i) => {
                  const part = components.find((p) => kanjiOf(p).character === c);
                  const radical = i === 0 && kanji.components[0] === c;
                  return (
                    <li key={c} lang={plugin.code}>
                      {/* FR-248: the radical opens its component page, with its family. */}
                      {radical ? (
                        <Link to={`/library/components/${encodeURIComponent(c)}`}>{c}</Link>
                      ) : part ? (
                        <Link to={`/library/kanji/${part.key}`}>{c}</Link>
                      ) : (
                        c
                      )}
                      {radical && <span lang="en">{` (${t('library.radical')})`}</span>}
                    </li>
                  );
                })}
              </Chips>
            </section>
          )}
        </div>
        <div>
          <section aria-labelledby="k-words">
            <h2 id="k-words">{t('library.words')}</h2>
            <SpeechProvider locale={plugin.ttsVoice.locale}>
              <Lines>
                {words.map((w) => {
                  // The plugin reads the word (#368), not lang-ja's data shape.
                  const word = listedWord(plugin, w);
                  return (
                    <WordLine key={w.key}>
                      <div>
                        {/* FR-093 (owner decision on #76): a listed word opens its word card. */}
                        <AnnotatedText
                          plugin={plugin}
                          tiles={[
                            {
                              surface: word.term,
                              base: word.term,
                              reading: word.term,
                              itemId: w.id,
                            },
                          ]}
                        />{' '}
                        {word.reading && <span lang={plugin.code}>{word.reading}</span>}
                        <small>
                          {[word.meaning, w.levelCode, stage(w)].filter(Boolean).join(' · ')}
                        </small>
                      </div>
                      <SpeakerButtons
                        reading={word.spoken}
                        what="word"
                        owner={{ type: 'item', id: w.id }}
                      />
                    </WordLine>
                  );
                })}
              </Lines>
            </SpeechProvider>
          </section>

          {activeCourseId !== null && (
            <section aria-labelledby="k-dictionary">
              <h2 id="k-dictionary">{t('dictionary.moreWords')}</h2>
              <DictionaryWords
                query={{ courseId: activeCourseId, character: kanji.character }}
                lang={plugin.code}
              />
            </section>
          )}

          {item.sentences.length > 0 && (
            <section aria-labelledby="k-sentences">
              <h2 id="k-sentences">{t('library.sentences')}</h2>
              <Lines>
                {item.sentences.map((s) => (
                  <li key={s.id}>
                    <p>
                      <AnnotatedText plugin={plugin} tiles={s.tokens} text={s.text} />
                    </p>
                    <SentenceCredit credit={s.credit} side="sentence" />
                    <p>{s.translation}</p>
                    <SentenceCredit credit={s.credit} side="translation" />
                  </li>
                ))}
              </Lines>
            </section>
          )}
          <NoteBlock key={item.key} itemKey={item.key} note={item.note} />
        </div>
      </Split>
    </Page>
  );
}
