import { Suspense, lazy } from 'react';
import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import type {
  LanguagePlugin,
  PracticeModeSession,
  TeachingCard as TeachingCardData,
  TeachingCardFields,
} from '@manabi/core';
import { SpeakerButton } from '../audio/SpeakerButton';
import type { ClipOwner } from '../audio/speech';
import { SentenceCredit } from '../library/SentenceCredit';
import { AnnotatedText } from '../text/AnnotatedText';
import { MixedText } from '../../ui';
import type { PlayerSession } from './lessonPlayer';
import { Card, Example, Phrase, Speakers, Term } from './playerStyles';
import { itemTile, newItems } from './teachingItems';
import { cardClip } from './upcomingClips';

// FR-071: Hanzi Writer loads only when a teaching card animates strokes (NFR-04 first load).
const StrokeCanvas = lazy(() =>
  import('../strokes/StrokeCanvas').then((m) => ({ default: m.StrokeCanvas })),
);

/** Product Spec section 5: a kanji's words, each as term, reading and meaning on one line. */
const WordList = styled.ul`
  padding: 0;
  list-style: none;
  li {
    display: flex;
    flex-wrap: wrap;
    gap: ${({ theme }) => theme.spacing(2)};
  }
`;

/** The credit button sits in the top-right corner of an example (FR-239). */
const ExampleBox = styled.div`
  position: relative;
`;

/** Product Spec section 6, FR-090: a teaching card's formation table; nothing when it has none. */
function Formation({ rows, lang }: { rows: TeachingCardFields['formation']; lang: string }) {
  const { t } = useTranslation();
  if (!rows || rows.length === 0) return null;
  return (
    <table>
      <caption>{t('player.formation')}</caption>
      <thead>
        <tr>
          <th scope="col">{t('player.wordType')}</th>
          <th scope="col">{t('player.form')}</th>
          <th scope="col">{t('player.example')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            <th scope="row">
              <MixedText text={row.wordType} lang={lang} />
            </th>
            <td lang={lang}>{row.form}</td>
            <td lang={lang}>{row.example}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Product Spec sections 4 and 6: one new item, as the course's plugin shows it (FR-141). */
function TeachingCard(props: {
  card: TeachingCardData;
  plugin: LanguagePlugin;
  sectionLevel: string;
}) {
  const { t } = useTranslation();
  // Product Spec section 5: a kanji's meaning and reading cards each show their part (#237).
  const { term, reading, meaning, spoken, formation } = props.plugin.teachingCard(
    props.card.item,
    props.sectionLevel,
    { facet: props.card.facet, words: props.card.words },
  );
  const lang = props.plugin.code;
  const wordClip = cardClip(props.card, spoken, props.plugin);
  const exampleClip = (id: number | null): ClipOwner | null =>
    id === null ? null : { type: 'sentence', id };
  return (
    <Card>
      {/* The session has no targetLang; the plugin code is the language code (ja). */}
      <Term>
        <AnnotatedText plugin={props.plugin} tiles={[itemTile(props.card.item, term)]} />
      </Term>
      {props.card.strokeAnimation && (
        <Suspense fallback={null}>
          <StrokeCanvas itemKey={props.card.item.key} character={term} mode="animate" />
        </Suspense>
      )}
      <dl>
        {reading && (
          <div>
            <dt>{props.plugin.readingLabel ?? t('player.reading')}</dt>
            <dd lang={lang}>{reading}</dd>
          </div>
        )}
        {meaning && (
          <div>
            <dt>{t('player.meaning')}</dt>
            <dd>
              <MixedText text={meaning} lang={lang} />
            </dd>
          </div>
        )}
      </dl>
      <Formation rows={formation} lang={lang} />
      {props.card.words.length > 0 && (
        <section aria-labelledby={`words-${props.card.item.id}-${props.card.facet}`}>
          <h3 id={`words-${props.card.item.id}-${props.card.facet}`}>
            <MixedText text={t('player.wordsUsing', { term })} lang={lang} />
          </h3>
          <WordList>
            {props.card.words.map((word) => {
              const fields = props.plugin.teachingCard(word, props.sectionLevel);
              return (
                <li key={word.id}>
                  <AnnotatedText plugin={props.plugin} tiles={[itemTile(word, fields.term)]} />
                  {fields.reading && <span lang={lang}>{fields.reading}</span>}
                  {fields.meaning && <span>{fields.meaning}</span>}
                </li>
              );
            })}
          </WordList>
        </section>
      )}
      {spoken && (
        <Speakers>
          <SpeakerButton what="word" reading={spoken} owner={wordClip} />
          <SpeakerButton what="word" reading={spoken} owner={wordClip} slow />
        </Speakers>
      )}
      {props.card.examples.map((example, i) => (
        <ExampleBox key={i}>
          <SentenceCredit credit={example.credit} />
          <dl>
            <div>
              <dt>{t('player.example')}</dt>
              <dd lang={lang}>
                {example.tiles.length > 0 ? (
                  <AnnotatedText plugin={props.plugin} tiles={example.tiles} text={example.text} />
                ) : (
                  example.text
                )}
              </dd>
              <dd>{example.translation}</dd>
            </div>
          </dl>
          <Speakers>
            <SpeakerButton
              what="example"
              reading={props.plugin.readingOf(example.tiles)}
              owner={exampleClip(example.sentenceId)}
            />
            <SpeakerButton
              what="example"
              reading={props.plugin.readingOf(example.tiles)}
              owner={exampleClip(example.sentenceId)}
              slow
            />
          </Speakers>
        </ExampleBox>
      ))}
    </Card>
  );
}

/**
 * FR-246, FR-041: a card the plugin made for a mode beyond the learner's path (FR-249: or for a
 * picked option not learned yet), as given.
 */
function PracticeCard({
  card,
  plugin,
}: {
  card: PracticeModeSession['teachingCards'][number];
  plugin: LanguagePlugin;
}) {
  const { t } = useTranslation();
  return (
    <Card>
      {/* FR-267: a saying shows the readings of its words, and they can be tapped. */}
      {card.termTiles ? (
        <Phrase lang={plugin.code}>
          <AnnotatedText plugin={plugin} text={card.term} tiles={card.termTiles} />
        </Phrase>
      ) : (
        <Term lang={plugin.code}>{card.term}</Term>
      )}
      <dl>
        {card.reading && (
          <div>
            <dt>{plugin.readingLabel ?? t('player.reading')}</dt>
            <dd lang={plugin.code}>{card.reading}</dd>
          </div>
        )}
        {card.meaning && (
          <div>
            <dt>{t('player.meaning')}</dt>
            <dd>
              <MixedText text={card.meaning} lang={plugin.code} />
            </dd>
          </div>
        )}
        {card.details?.map(({ label, text, target }) => (
          <div key={label}>
            <dt>{label}</dt>
            {target && (
              <Example lang={plugin.code}>
                <AnnotatedText plugin={plugin} text={target.text} tiles={target.tiles} />
              </Example>
            )}
            <dd>
              <MixedText text={text} lang={plugin.code} />
            </dd>
          </div>
        ))}
      </dl>
      {/* FR-249: a conjugation form's rules. */}
      <Formation rows={card.formation} lang={plugin.code} />
      {card.spoken && (
        <Speakers>
          <SpeakerButton what="word" reading={card.spoken} owner={null} />
          <SpeakerButton what="word" reading={card.spoken} owner={null} slow />
        </Speakers>
      )}
    </Card>
  );
}

/** The session's teaching card at `index`, under a heading that says which it is. */
export function TeachingStep({
  session,
  index,
  plugin,
}: {
  session: PlayerSession;
  index: number;
  plugin: LanguagePlugin;
}) {
  const { t } = useTranslation();
  if ('practiceMode' in session) {
    return (
      <>
        <h1>{t('player.newItem', { n: index + 1, total: session.teachingCards.length })}</h1>
        <PracticeCard card={session.teachingCards[index]!} plugin={plugin} />
      </>
    );
  }
  if (!('teachingCards' in session && 'sectionLevel' in session)) return null;
  const cards = session.teachingCards;
  const card = cards[index]!;
  // A reading card comes back to an item already introduced; its heading says so.
  const n = newItems(cards.slice(0, index + 1)).length;
  const total = newItems(cards).length;
  return (
    <>
      <h1>
        {card.refresher ? (
          // FR-041 (#256): an item from an earlier lesson, shown again as a review.
          <>
            {t('player.refresher')}{' '}
            <span lang={plugin.code}>
              {plugin.teachingCard(card.item, session.sectionLevel).term}
            </span>
          </>
        ) : card.facet === 'reading' ? (
          <>
            {t('player.readingOf')}{' '}
            <span lang={plugin.code}>
              {plugin.teachingCard(card.item, session.sectionLevel).term}
            </span>
          </>
        ) : (
          t('player.newItem', { n, total })
        )}
      </h1>
      <TeachingCard
        // A fresh card each time, so its stroke animation and audio start over.
        key={index}
        card={card}
        plugin={plugin}
        sectionLevel={session.sectionLevel}
      />
    </>
  );
}
