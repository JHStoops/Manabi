import { useEffect, useState, useRef } from 'react';
import type { FormEvent } from 'react';
import styled from '@emotion/styled';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { STUDY_LIST_NAME_MAX } from '@manabi/core';
import type { StudyListSummary } from '@manabi/core';
import { apiErrorMessage } from '../auth/ui';
import { useApi, useSettings } from '../../state/session';
import { panel, tapTarget } from '../../theme';
import { Button, Field, focusOnMount } from '../../ui';
import { BackLink } from './BackLink';
import { PageTitle } from '../../state/pageTitle';

// FR-250: the learner's study lists in the active course, with item and learned counts; create,
// rename and delete them here.

const Lists = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing(2)};
  li {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => theme.spacing(2)};
    ${({ theme }) => panel(theme)};
    padding: ${({ theme }) => theme.spacing(2)} ${({ theme }) => theme.spacing(2)}
      ${({ theme }) => theme.spacing(2)} ${({ theme }) => theme.spacing(4)};
  }
  form {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: ${({ theme }) => theme.spacing(2)};
  }
`;

const Open = styled(Link)`
  ${({ theme }) => tapTarget(theme)};
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  display: flex;
  flex-direction: column;
  justify-content: center;
  color: ${({ theme }) => theme.colors.text};
  text-decoration: none;
  small {
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;

const Create = styled.form`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: ${({ theme }) => theme.spacing(2)};
  margin-bottom: ${({ theme }) => theme.spacing(5)};
  label {
    flex: 1 1 14rem;
    max-width: 28rem;
    margin: 0;
  }
`;

function ListRow({
  list,
  onChange,
  onError,
}: {
  list: StudyListSummary;
  onChange: (list: StudyListSummary | null) => void;
  onError: (message: string) => void;
}) {
  const { t } = useTranslation();
  const api = useApi();
  const [renaming, setRenaming] = useState(false);
  // WCAG 2.4.3: when the form closes, the focus goes back to the button that opened it.
  const wasRenaming = useRef(false);
  const [name, setName] = useState(list.name);
  const path = { params: { path: { id: String(list.id) } } };

  const rename = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    api.PATCH('/api/v1/study-lists/{id}', { ...path, body: { name: name.trim() } }).then(
      (renamed) => {
        setRenaming(false);
        onChange(renamed);
      },
      (err) => onError(apiErrorMessage(t, err)),
    );
  };

  const remove = () => {
    if (!window.confirm(t('studyLists.confirmDelete', { name: list.name }))) return;
    api.DELETE('/api/v1/study-lists/{id}', path).then(
      () => onChange(null),
      (err) => onError(apiErrorMessage(t, err)),
    );
  };

  if (renaming) {
    return (
      <form onSubmit={rename}>
        <Field
          label={t('studyLists.name')}
          value={name}
          required
          maxLength={STUDY_LIST_NAME_MAX}
          autoFocus
          onChange={(event) => setName(event.target.value)}
        />
        <Button type="submit" aria-disabled={!name.trim()}>
          {t('studyLists.save')}
        </Button>
        <Button type="button" variant="secondary" onClick={() => setRenaming(false)}>
          {t('studyLists.cancel')}
        </Button>
      </form>
    );
  }
  return (
    <>
      <Open to={`/library/lists/${list.id}`}>
        <strong>{list.name}</strong>
        <small>
          {t('studyLists.counts', { count: list.itemCount, learned: list.learnedCount })}
        </small>
      </Open>
      <Button
        type="button"
        variant="quiet"
        ref={wasRenaming.current ? focusOnMount : undefined}
        aria-label={t('studyLists.renameList', { name: list.name })}
        onClick={() => {
          setName(list.name);
          wasRenaming.current = true;
          setRenaming(true);
        }}
      >
        {t('studyLists.rename')}
      </Button>
      <Button
        type="button"
        variant="quiet"
        aria-label={t('studyLists.deleteList', { name: list.name })}
        onClick={remove}
      >
        {t('studyLists.delete')}
      </Button>
    </>
  );
}

export default function StudyListsPage() {
  const { t } = useTranslation();
  const api = useApi();
  const { activeCourseId } = useSettings();
  const heading = useRef<HTMLHeadingElement>(null);
  const [lists, setLists] = useState<StudyListSummary[] | null>(null);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (activeCourseId === null) return;
    let current = true;
    api.GET('/api/v1/study-lists', { params: { query: { courseId: activeCourseId } } }).then(
      (found) => current && setLists(found.lists),
      (err) => current && setProblem(apiErrorMessage(t, err)),
    );
    return () => {
      current = false;
    };
  }, [api, activeCourseId, t]);

  if (activeCourseId === null) return <p>{t('studyLists.noCourse')}</p>;
  if (!lists) return problem ? <p role="alert">{problem}</p> : <p>{t('app.loading')}</p>;

  const byName = (all: StudyListSummary[]) => all.sort((a, b) => a.name.localeCompare(b.name));
  const create = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setProblem(null);
    api.POST('/api/v1/study-lists', { body: { courseId: activeCourseId, name: name.trim() } }).then(
      (list) => {
        setName('');
        setLists(byName([...lists, list]));
      },
      (err) => setProblem(apiErrorMessage(t, err)),
    );
  };

  return (
    <>
      <BackLink to="/library">{t('area.library')}</BackLink>
      <PageTitle title={t('studyLists.title')} />
      <h1 ref={heading} tabIndex={-1}>
        {t('studyLists.title')}
      </h1>
      <Create onSubmit={create}>
        <Field
          label={t('studyLists.name')}
          value={name}
          required
          maxLength={STUDY_LIST_NAME_MAX}
          onChange={(event) => setName(event.target.value)}
        />
        <Button type="submit" aria-disabled={!name.trim()}>
          {t('studyLists.create')}
        </Button>
      </Create>
      {problem && <p role="alert">{problem}</p>}
      {lists.length === 0 && <p>{t('studyLists.none')}</p>}
      <Lists aria-label={t('studyLists.title')}>
        {lists.map((list) => (
          <li key={list.id}>
            <ListRow
              list={list}
              onError={setProblem}
              onChange={(changed) => {
                setProblem(null);
                const rest = lists.filter((l) => l.id !== list.id);
                setLists(changed ? byName([...rest, changed]) : rest);
                // A deleted list's buttons are gone; go on from the top.
                if (!changed) heading.current?.focus();
              }}
            />
          </li>
        ))}
      </Lists>
    </>
  );
}
