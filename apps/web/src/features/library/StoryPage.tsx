import { panel } from '../../theme';
import { useEffect, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { LanguagePlugin, StoryDetail, StorySentence } from '@manabi/core';
import { SpeakerButtons } from '../audio/SpeakerButton';
import { SpeechProvider } from '../audio/speech';
import { apiErrorMessage } from '../auth/ui';
import { AnnotatedText } from '../text/AnnotatedText';
import { loadPlugins, plugins } from '../../state/plugins';
import { useApi } from '../../state/session';
import { Button, Segmented } from '../../ui';
import { BackLink } from './BackLink';
import { Practice } from './PracticeLink';
import { PageTitle } from '../../state/pageTitle';

// FR-253: a story, read one sentence at a time or all at once. Each sentence has tap-to-define
// (FR-093), furigana (FR-140), audio (FR-130) and a translation the learner opens on demand.
// Nothing blocks reading; the position is saved on Next and on "Done reading".

const Controls = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing(2)};
  margin: ${({ theme }) => theme.spacing(3)} 0;
`;

const Page = styled.div`
  max-width: 760px;
  margin: 0 auto;
  > [role='group'] + p {
    margin: ${({ theme }) => theme.spacing(4)} 0 ${({ theme }) => theme.spacing(2)};
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
  }
  > [role='note'] {
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;

/** Back and Next: as wide as a thumb needs on a phone. */
const Steps = styled(Controls)`
  button {
    flex: 1 1 8rem;
    min-height: 52px;
  }
`;

const Block = styled.div`
  ${({ theme }) => panel(theme)};
  padding: ${({ theme }) => theme.spacing(4)} ${({ theme }) => theme.spacing(5)};
  margin: ${({ theme }) => theme.spacing(3)} 0;
  font-size: ${({ theme }) => theme.fontSizes.title};
  line-height: 2;
  overflow-wrap: anywhere;
  p {
    margin: ${({ theme }) => theme.spacing(1)} 0;
    font-size: ${({ theme }) => theme.fontSizes.body};
    line-height: 1.5;
  }
`;

function Sentence({
  sentence,
  plugin,
  learnedKeys,
}: {
  sentence: StorySentence;
  plugin: LanguagePlugin;
  learnedKeys: StoryDetail['learnedKeys'];
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const id = `story-translation-${sentence.id}`;
  return (
    <Block>
      <span lang={plugin.code}>
        <AnnotatedText
          plugin={plugin}
          tiles={sentence.tiles}
          text={sentence.text}
          learnedKeys={learnedKeys}
        />
      </span>{' '}
      <SpeakerButtons
        reading={plugin.readingOf(sentence.tiles)}
        what="example"
        owner={{ type: 'sentence', id: sentence.id }}
      />{' '}
      <Button
        type="button"
        variant="quiet"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {t('stories.showTranslation')}
      </Button>
      <p id={id} hidden={!open}>
        {sentence.translation}
      </p>
    </Block>
  );
}

export default function StoryPage() {
  const { t } = useTranslation();
  const api = useApi();
  const { key = '' } = useParams();
  const { pathname } = useLocation();
  const [story, setStory] = useState<StoryDetail | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [wholePage, setWholePage] = useState(false);
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [beyondDismissed, setBeyondDismissed] = useState(false);
  const positionRef = useRef<HTMLParagraphElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Back/Next move focus to the position line so a screen reader announces the new sentence.
  useEffect(() => {
    if (moved.current) positionRef.current?.focus();
    moved.current = false;
  }, [index]);

  useEffect(() => {
    let current = true;
    setStory(null);
    setProblem(null);
    setDone(false);
    const load = async () => {
      const found = await api.GET('/api/v1/stories/{key}', { params: { path: { key } } });
      await loadPlugins([found.plugin]);
      return found;
    };
    load().then(
      (found) => {
        if (!current) return;
        setStory(found);
        // Open at the saved position; a finished story opens at its start.
        setIndex(found.position < found.sentenceCount ? found.position : 0);
      },
      (err) => current && setProblem(apiErrorMessage(t, err)),
    );
    return () => {
      current = false;
    };
  }, [api, key, t]);

  if (problem) return <p role="alert">{problem}</p>;
  if (!story) return <p>{t('app.loading')}</p>;
  const plugin = plugins.has(story.plugin) ? plugins.get(story.plugin) : undefined;
  if (!plugin) return <p role="alert">{t('app.courseLoadFailed')}</p>;

  const sentences = story.paragraphs.flat();
  const last = sentences.length - 1;
  // shortcut: a failed progress save is not retried or shown; add a retry if learners lose
  // their place.
  const save = (position: number) =>
    void api
      .PUT('/api/v1/stories/{key}/progress', {
        params: { path: { key } },
        body: { position },
      })
      .catch(() => undefined);
  const finish = () => {
    save(sentences.length);
    setDone(true);
    // The button unmounts; keep focus on the page instead of dropping it to the body.
    titleRef.current?.focus();
  };
  const finished = done || story.position >= sentences.length;
  const doneButton = (
    <Button type="button" onClick={finish}>
      {t('stories.doneReading')}
    </Button>
  );

  return (
    <SpeechProvider locale={plugin.ttsVoice.locale}>
      <Page>
        <BackLink to="/library/stories">{t('stories.title')}</BackLink>
        <PageTitle title={story.title} />
        <h1 ref={titleRef} tabIndex={-1}>
          {story.icon && <span aria-hidden="true">{story.icon} </span>}
          {story.title}
        </h1>
        {story.beyond && !beyondDismissed && (
          <p role="note">
            {t('stories.beyond', {
              level: story.beyond.levelCode,
              unit: story.beyond.unitTitle,
            })}{' '}
            <Button type="button" variant="quiet" onClick={() => setBeyondDismissed(true)}>
              {t('stories.dismiss')}
            </Button>
          </p>
        )}
        <Segmented role="group" aria-label={t('stories.view')}>
          <button type="button" aria-pressed={!wholePage} onClick={() => setWholePage(false)}>
            {t('stories.bySentence')}
          </button>
          <button type="button" aria-pressed={wholePage} onClick={() => setWholePage(true)}>
            {t('stories.fullPage')}
          </button>
        </Segmented>
        {wholePage ? (
          <>
            {story.paragraphs.map((paragraph) => (
              <section key={paragraph[0]!.id}>
                {paragraph.map((sentence) => (
                  <Sentence
                    key={sentence.id}
                    sentence={sentence}
                    plugin={plugin}
                    learnedKeys={story.learnedKeys}
                  />
                ))}
              </section>
            ))}
            {!finished && doneButton}
          </>
        ) : (
          <>
            <p ref={positionRef} tabIndex={-1}>
              {t('stories.sentenceOf', { position: index + 1, total: sentences.length })}
            </p>
            <Sentence
              key={sentences[index]!.id}
              sentence={sentences[index]!}
              plugin={plugin}
              learnedKeys={story.learnedKeys}
            />
            <Steps>
              <Button
                type="button"
                variant="secondary"
                disabled={index === 0}
                onClick={() => {
                  moved.current = true;
                  setIndex(index - 1);
                }}
              >
                {t('stories.back')}
              </Button>
              {index < last ? (
                <Button
                  type="button"
                  onClick={() => {
                    save(index + 1);
                    moved.current = true;
                    setIndex(index + 1);
                  }}
                >
                  {t('stories.next')}
                </Button>
              ) : (
                !finished && doneButton
              )}
            </Steps>
          </>
        )}
        {/* The questions follow the last sentence; they are never required. */}
        {finished && story.questionCount > 0 && (
          <Practice to={`/story/${encodeURIComponent(story.key)}`} state={{ from: pathname }}>
            {t('stories.answerQuestions')}
          </Practice>
        )}
      </Page>
    </SpeechProvider>
  );
}
