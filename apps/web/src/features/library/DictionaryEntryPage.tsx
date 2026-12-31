import { useContext } from 'react';
import styled from '@emotion/styled';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SpeakerButtons } from '../audio/SpeakerButton';
import { SpeechProvider } from '../audio/speech';
import { AnnotatedText } from '../text/AnnotatedText';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { useSettings } from '../../state/session';
import { BackLink, useBackState } from './BackLink';
import { Header, ItemPage } from './layout';
import { SentenceCredit } from './SentenceCredit';
import { useLoaded } from '../useLoaded';
import { PageTitle } from '../../state/pageTitle';

// FR-271: a dictionary entry's page. A course word's is its Word page; any other entry's is view
// only: meanings, readings, examples and speech, with no list or practice buttons.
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

export default function DictionaryEntryPage() {
  const { t } = useTranslation();
  const plugin = useContext(ActivePluginContext);
  const pluginStatus = useContext(ActivePluginStatusContext);
  const { activeCourseId } = useSettings();
  const { sourceId = '' } = useParams();
  const { state } = useLocation();
  const back = useBackState();
  const { data, problem } = useLoaded(
    (api) =>
      activeCourseId === null
        ? null
        : api.GET('/api/v1/dictionary/entries/{sourceId}', {
            params: { path: { sourceId }, query: { courseId: activeCourseId } },
          }),
    [sourceId, activeCourseId],
  );

  if (activeCourseId === null) return <p>{t('dictionary.noCourse')}</p>;
  if (problem) return <p role="alert">{problem}</p>;
  if (plugin === null && pluginStatus === 'none') return <p>{t('library.wordUnavailable')}</p>;
  if (plugin === null && pluginStatus === 'error')
    return <p role="alert">{t('app.courseLoadFailed')}</p>;
  if (!data || !plugin) return <p>{t('app.loading')}</p>;

  const { entry, sentences } = data;
  if (entry.item)
    return (
      <Navigate replace to={`/library/words/${encodeURIComponent(entry.item.key)}`} state={state} />
    );
  const others = [...entry.spellings, ...entry.readings];
  const sentence = sentences[0];

  return (
    <SpeechProvider locale={plugin.ttsVoice.locale}>
      <ItemPage>
        <BackLink to={back?.to ?? '/library/dictionary'}>
          {back?.label ?? t('dictionary.title')}
        </BackLink>
        <Header>
          <div>
            <PageTitle title={entry.written} />
            <h1 lang={plugin.code}>{entry.written}</h1>
            {entry.reading !== entry.written && (
              <Reading lang={plugin.code}>{entry.reading}</Reading>
            )}
            {others.length > 0 && (
              <p>
                {t('dictionary.also')}{' '}
                <span lang={plugin.code}>{new Intl.ListFormat(plugin.code).format(others)}</span>
              </p>
            )}
          </div>
          <SpeakerButtons
            reading={entry.reading}
            what="word"
            owner={{ type: 'entry', id: entry.id }}
          />
        </Header>
        <section aria-labelledby="word-meanings">
          <h2 id="word-meanings">{t('library.meanings')}</h2>
          <Senses>
            {entry.senses.map((s, i) => (
              <li key={i}>
                {s.meanings.join('; ')}
                {s.partsOfSpeech.length > 0 && (
                  <small> {t('library.partOfSpeech', { pos: s.partsOfSpeech.join(', ') })}</small>
                )}
              </li>
            ))}
          </Senses>
        </section>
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
      </ItemPage>
    </SpeechProvider>
  );
}
