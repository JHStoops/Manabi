import { Actions, Glyph, Header, ItemPage, Lines } from './layout';
import { useContext, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { LibraryItem, LibraryItemDetail } from '@manabi/core';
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
import { listedWord } from './cardItem';
import { ItemProgressButtons } from './ItemProgressButtons';
import { NoteBlock } from './NoteBlock';
import { PracticeLink } from './PracticeLink';
import { PageTitle } from '../../state/pageTitle';

// FR-070, FR-071, FR-241, Product Spec section 5 (Kanji library: "The same stroke animation, trace
// and draw features apply to kana"): one kana from GET /items/:key, with the kanji page's canvas.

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
    <ItemPage>
      <BackLink to="/library">{t('area.library')}</BackLink>
      <Header>
        <Glyph lang={plugin.code}>{kana.character}</Glyph>
        <div>
          <PageTitle title={`${kana.character} ${kana.romaji}`} />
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
        <ItemProgressButtons item={item} onChange={setItem} />
      </Actions>

      {hasCanvas && (
        <section aria-labelledby="a-strokes">
          <h2 id="a-strokes">{t('library.strokeOrder')}</h2>
          <StrokeCanvas
            itemKey={item.key}
            character={kana.character}
            mode={practice ? 'trace' : 'animate'}
          />
          <Actions>
            <Button variant="secondary" type="button" onClick={() => setPractice(!practice)}>
              {t(practice ? 'library.watchAnimation' : 'library.practiceDrawing')}
            </Button>
          </Actions>
        </section>
      )}

      {words.length > 0 && (
        <section aria-labelledby="a-words">
          <h2 id="a-words">{t('library.words')}</h2>
          <Lines>
            {words.map((w) => {
              // The plugin reads the word (#368), not lang-ja's data shape.
              const word = listedWord(plugin, w);
              return (
                <li key={w.key}>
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
                  {word.reading && <span lang={plugin.code}>{word.reading}</span>} {word.meaning}
                </li>
              );
            })}
          </Lines>
        </section>
      )}
      <NoteBlock key={item.key} itemKey={item.key} note={item.note} />
    </ItemPage>
  );
}
