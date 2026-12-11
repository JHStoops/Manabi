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
import { tapTarget } from '../../theme';
import { AddToList } from './AddToList';
import { BackLink } from './BackLink';
import { ItemProgressButtons } from './ItemProgressButtons';
import { NoteBlock } from './NoteBlock';
import { PracticeLink } from './PracticeLink';
import { SentenceCredit } from './SentenceCredit';
import { grammarOf } from './grammar';
import { bandOf } from './ItemTile';
import { Markdown } from './Markdown';

// FR-090: pattern header, formation table, explanation, examples with audio and furigana, and
// related points (Product Spec section 6).
// shortcut: the matched pattern is not highlighted in examples (sentences store no match span);
// add it when sentences carry detection spans.

// IF-03: related point links are 44 px tap targets. Links inside the explanation's running text
// are exempt, as inline links are under WCAG 2.5.8.
const LinkList = styled.ul`
  li a {
    ${({ theme }) => tapTarget(theme)};
    display: inline-flex;
    align-items: center;
  }
`;

const Table = styled.table`
  border-collapse: collapse;
  th,
  td {
    border: 1px solid ${({ theme }) => theme.colors.border};
    padding: ${({ theme }) => theme.spacing(2)};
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
    <>
      <BackLink to="/library/grammar">{t('grammar.title')}</BackLink>
      <header>
        <h1 lang={plugin?.code}>{pattern}</h1>
        {meaning && <p>{meaning}</p>}
        <p>
          {item.levelCode && <span>{t('grammar.level', { level: item.levelCode })}</span>}
          {item.stage === null ? t('grammar.notYetLearned') : t(`stage.${bandOf(item.stage)}`)}
        </p>
        {item.taught && <PracticeLink itemKey={item.key} />}
        <AddToList itemKey={item.key} />
        <ItemProgressButtons item={item} onChange={setItem} />
      </header>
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
                  <td>{row.wordType}</td>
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
          <ul>
            {item.sentences.map((s) => (
              <li key={s.id}>
                {plugin ? (
                  // shortcut: no learned-items list here, so furigana "unlearned only" shows all;
                  // pass the learner's items once #403 exposes them.
                  <AnnotatedText plugin={plugin} tiles={s.tokens} text={s.text} learnedItems={[]} />
                ) : (
                  s.text
                )}
                {plugin && (
                  <SpeakerButtons
                    what="example"
                    reading={plugin.readingOf(s.tokens)}
                    owner={{ type: 'sentence', id: s.id }}
                  />
                )}
                <SentenceCredit credit={s.credit} side="sentence" />
                <div>{s.translation}</div>
                <SentenceCredit credit={s.credit} side="translation" />
              </li>
            ))}
          </ul>
        </section>
      )}
      {related.length > 0 && (
        <section>
          <h2>{t('grammar.related')}</h2>
          <LinkList>
            {related.map((point) => (
              <li key={point.key}>
                <Link to={`/library/grammar/${encodeURIComponent(point.key)}`}>
                  {grammarOf(point).pattern}
                </Link>
              </li>
            ))}
          </LinkList>
        </section>
      )}
      <NoteBlock key={item.key} itemKey={item.key} note={item.note} />
    </>
  );
}
