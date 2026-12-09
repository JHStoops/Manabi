import { useContext, useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { LibraryItem, LibraryItemDetail } from '@manabi/core';
import { tapTarget } from '../../theme';
import { useApi } from '../../state/session';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { SpeakerButtons } from '../audio/SpeakerButton';
import { SpeechProvider } from '../audio/speech';
import { apiErrorMessage } from '../auth/ui';
import { Button } from '../../ui';
import { StrokeCanvas } from '../strokes/StrokeCanvas';
import { AnnotatedText } from '../text/AnnotatedText';
import { AddToList } from './AddToList';
import { BackLink } from './BackLink';
import { ItemProgressButtons } from './ItemProgressButtons';
import { NoteBlock } from './NoteBlock';
import { PracticeLink } from './PracticeLink';

// FR-070, FR-071, FR-241, Product Spec section 5 (Kanji library: "The same stroke animation, trace
// and draw features apply to kana"): one kana from GET /items/:key, with the kanji page's canvas.

const Page = styled.article`
  max-width: 40rem;
  margin: 0 auto;
  overflow-wrap: anywhere;
  section {
    margin-top: ${({ theme }) => theme.spacing(4)};
  }
  h2 {
    font-size: ${({ theme }) => theme.fontSizes.body};
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  /* IF-03: word links are tappable at 44 px. */
  li a {
    ${({ theme }) => tapTarget(theme)};
    display: inline-flex;
    align-items: center;
  }
`;

const Glyph = styled.span`
  font-size: 5rem;
  line-height: 1;
`;

const Header = styled.header`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing(3)};
  p {
    margin: 0;
  }
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(2)};
`;

type Kana = { character: string; script: 'hiragana' | 'katakana'; romaji: string };

// The imported data is authoritative; the page only reads the fields it shows.
const kanaOf = (item: LibraryItem) => item.data as unknown as Kana;

export default function KanaDetailPage() {
  const { key = '' } = useParams();
  const { t } = useTranslation();
  const api = useApi();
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
  if (item.type !== 'kana') return <p role="alert">{t('library.notKana')}</p>;

  const kana = kanaOf(item);
  if (typeof kana.character !== 'string') return <p role="alert">{t('library.notKana')}</p>;
  const stage =
    item.stage === null ? t('library.notStarted') : t('library.stage', { stage: item.stage });
  const words = item.links
    .filter((l) => l.kind === 'contains' && l.direction === 'incoming')
    .map((l) => l.item)
    .sort((a, b) => Number(b.stage !== null) - Number(a.stage !== null));
  // Stroke data is per single character; a digraph such as きゃ has no canvas.
  const hasCanvas = [...kana.character].length === 1;

  return (
    <Page>
      <BackLink to="/library">{t('area.library')}</BackLink>
      <Header>
        <Glyph lang={plugin.code}>{kana.character}</Glyph>
        <div>
          <h1>{kana.romaji}</h1>
          <p>{[t(`library.script.${kana.script}`), stage].join(' · ')}</p>
        </div>
        {/* FR-130, #315: the kana's server clip, so it plays with no device voice. */}
        <SpeechProvider locale={plugin.ttsVoice.locale}>
          <SpeakerButtons
            reading={kana.character}
            what="word"
            owner={{ type: 'item', id: item.id }}
          />
        </SpeechProvider>
      </Header>
      <Actions>
        {item.taught && <PracticeLink itemKey={item.key} />}
        <AddToList itemKey={item.key} />
      </Actions>
      <ItemProgressButtons item={item} onChange={setItem} />

      {hasCanvas && (
        <section aria-labelledby="a-strokes">
          <h2 id="a-strokes">{t('library.strokeOrder')}</h2>
          <StrokeCanvas
            itemKey={item.key}
            character={kana.character}
            mode={practice ? 'trace' : 'animate'}
          />
          <Button variant="secondary" type="button" onClick={() => setPractice(!practice)}>
            {t(practice ? 'library.watchAnimation' : 'library.practiceDrawing')}
          </Button>
        </section>
      )}

      {words.length > 0 && (
        <section aria-labelledby="a-words">
          <h2 id="a-words">{t('library.words')}</h2>
          <ul>
            {words.map((w) => {
              const word = w.data as {
                written: string;
                reading: string;
                senses: { meanings: string[] }[];
              };
              return (
                <li key={w.key}>
                  {/* FR-093 (owner decision on #76): a listed word opens its word card. */}
                  <AnnotatedText
                    plugin={plugin}
                    tiles={[
                      {
                        surface: word.written,
                        base: word.written,
                        reading: word.written,
                        itemId: w.id,
                      },
                    ]}
                    learnedItems={[]}
                  />{' '}
                  <span lang={plugin.code}>{word.reading}</span>{' '}
                  {word.senses[0]?.meanings.join(', ')}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <NoteBlock key={item.key} itemKey={item.key} note={item.note} />
    </Page>
  );
}
