import { Actions, Chips, Header, ItemPage, Lines, WordLine } from './layout';
import { useContext, useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { LibraryItemDetail } from '@manabi/core';
import { useApi } from '../../state/session';
import { ActivePluginContext } from '../../state/plugins';
import { SpeechProvider } from '../audio/speech';
import { SpeakerButtons } from '../audio/SpeakerButton';
import { apiErrorMessage } from '../auth/ui';
import { AnnotatedText } from '../text/AnnotatedText';
import { AddToList } from './AddToList';
import { BackLink } from './BackLink';
import { ItemProgressButtons } from './ItemProgressButtons';
import { NoteBlock } from './NoteBlock';
import { PracticeLink } from './PracticeLink';
import { SentenceCredit } from './SentenceCredit';
import { grammarOf } from './grammar';
import { bandOf } from './ItemTile';
import { Markdown } from './Markdown';
import { PageTitle } from '../../state/pageTitle';
import { MixedText } from '../../ui';

// FR-090: pattern header, formation table, explanation, examples with audio and furigana, and
// related points (Product Spec section 6).
// shortcut: the matched pattern is not highlighted in examples (sentences store no match span);
// add it when sentences carry detection spans.

const Meaning = styled.span`
  font-size: 1.25rem;
`;

const Text = styled.div`
  font-size: 1.125rem;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  /* A word stays whole: with the page's own wrapping, a short column split “estar”. */
  overflow-wrap: break-word;
  th {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
    font-weight: 500;
  }
  tbody tr {
    border-top: 1px solid ${({ theme }) => theme.colors.border};
  }
  th,
  td {
    padding: ${({ theme }) => theme.spacing(3)} ${({ theme }) => theme.spacing(2)};
    text-align: left;
  }
`;

export default function GrammarPointPage() {
  const plugin = useContext(ActivePluginContext);
  return (
    <SpeechProvider locale={plugin?.ttsVoice.locale ?? ''}>
      <GrammarPoint />
    </SpeechProvider>
  );
}

function GrammarPoint() {
  const { t } = useTranslation();
  const api = useApi();
  const { key = '' } = useParams();
  const plugin = useContext(ActivePluginContext);
  const [item, setItem] = useState<LibraryItemDetail | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setItem(null);
    setProblem(null);
    api.GET('/api/v1/items/{key}', { params: { path: { key } } }).then(
      (body) => current && setItem(body),
      (err: unknown) => current && setProblem(apiErrorMessage(t, err)),
    );
    return () => {
      current = false;
    };
  }, [api, key, t]);

  if (problem) return <p role="alert">{problem}</p>;
  if (!item) return <p>{t('app.loading')}</p>;

  const { pattern, meaning, formation, explanation } = grammarOf(item);
  const related = [
    ...new Map(
      item.links
        .filter((l) => l.kind === 'related' && l.item.type === 'grammar')
        .map((l) => [l.item.key, l.item]),
    ).values(),
  ];
  return (
    <ItemPage>
      <BackLink to="/library/grammar">{t('grammar.title')}</BackLink>
      <Header>
        <div>
          <PageTitle title={pattern} />
          <h1>
            <MixedText text={pattern} />
          </h1>
          {meaning && (
            <Meaning>
              <MixedText text={meaning} />
            </Meaning>
          )}
          <p>
            {[
              item.levelCode && t('grammar.level', { level: item.levelCode }),
              item.stage === null ? t('grammar.notYetLearned') : t(`stage.${bandOf(item.stage)}`),
            ]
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
      {formation.length > 0 && (
        <section>
          <h2>{t('grammar.formation')}</h2>
          <Table>
            <thead>
              <tr>
                <th>{t('grammar.wordType')}</th>
                <th>{t('grammar.form')}</th>
                <th>{t('grammar.example')}</th>
              </tr>
            </thead>
            <tbody>
              {formation.map((row) => (
                <tr key={row.wordType}>
                  <td>
                    <MixedText text={row.wordType} />
                  </td>
                  <td lang={plugin?.code}>{row.form}</td>
                  <td lang={plugin?.code}>{row.example}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </section>
      )}
      {explanation && (
        <section>
          <h2>{t('grammar.explanation')}</h2>
          <Markdown source={explanation} />
        </section>
      )}
      {item.sentences.length > 0 && (
        <section>
          <h2>{t('grammar.examples')}</h2>
          <Lines>
            {item.sentences.map((s) => (
              <WordLine key={s.id}>
                <div>
                  <Text>
                    {plugin ? (
                      <AnnotatedText plugin={plugin} tiles={s.tokens} text={s.text} />
                    ) : (
                      s.text
                    )}
                  </Text>
                  <SentenceCredit credit={s.credit} side="sentence" />
                  <div>{s.translation}</div>
                  <SentenceCredit credit={s.credit} side="translation" />
                </div>
                {plugin && (
                  <SpeakerButtons
                    what="example"
                    reading={plugin.readingOf(s.tokens)}
                    owner={{ type: 'sentence', id: s.id }}
                  />
                )}
              </WordLine>
            ))}
          </Lines>
        </section>
      )}
      {related.length > 0 && (
        <section>
          <h2>{t('grammar.related')}</h2>
          <Chips>
            {related.map((point) => (
              <li key={point.key}>
                <Link to={`/library/grammar/${encodeURIComponent(point.key)}`}>
                  <MixedText text={grammarOf(point).pattern} />
                </Link>
              </li>
            ))}
          </Chips>
        </section>
      )}
      <NoteBlock key={item.key} itemKey={item.key} note={item.note} />
    </ItemPage>
  );
}
