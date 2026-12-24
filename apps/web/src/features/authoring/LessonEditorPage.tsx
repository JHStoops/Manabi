import { useEffect, useState, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { exerciseTypeIds } from '@manabi/core';
import type { LessonEditor, SessionExercise } from '@manabi/core';
import { loadPlugins, plugins } from '../../state/plugins';
import { useApi } from '../../state/session';
import { apiErrorMessage } from '../auth/ui';
import { Form, Section } from '../admin/ui';
import { Button, MixedText, StatusLine } from '../../ui';
import { Breadcrumbs } from './Breadcrumbs';
import { DetachedPin } from './DetachedPin';
import { ExerciseForm, exerciseSummary as summary } from './ExerciseForm';
import { ItemPicker } from './ItemPicker';
import { PageTitle } from '../../state/pageTitle';

// FR-223, FR-224, FR-049, Product Spec section 11: the lesson editor. Choose the new items, then
// let the generators make exercises to pin, or hand-write them; edit or remove stored ones, and
// preview the lesson in the real player without recording progress. The lesson's course names its
// plugin, looked up in the app's one registry (FR-242, #364).

/** What the form is open on: a new exercise of a type, or a stored one. */
type Editing = {
  type: string;
  origin: 'authored' | 'pinned';
  id?: number;
  payload?: Record<string, unknown>;
  original?: Record<string, unknown>;
} | null;

export default function LessonEditorPage() {
  const { t } = useTranslation();
  const api = useApi();
  const { lessonId = '' } = useParams();
  const [editor, setEditor] = useState<LessonEditor | null>(null);
  const [generated, setGenerated] = useState<SessionExercise[] | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  // Keys the form per opening, so the first save of a new exercise keeps its warnings shown.
  const [opened, setOpened] = useState(0);
  const open = (next: Editing) => {
    setOpened((n) => n + 1);
    setEditing(next);
  };
  const [newType, setNewType] = useState(exerciseTypeIds()[0] ?? '');
  const exercisesHeading = useRef<HTMLHeadingElement>(null);
  const [message, setMessage] = useState('');
  // A move is computed from the last server state, so the pickers wait for each save.
  const [busy, setBusy] = useState(false);
  const params = { path: { id: lessonId } };

  const load = () =>
    api
      .GET('/api/v1/authoring/lessons/{id}/editor', { params })
      .then(async (found) => {
        await loadPlugins([found.lesson.plugin]);
        setEditor(found);
      })
      .catch((err: unknown) => setMessage(apiErrorMessage(t, err)));
  useEffect(() => {
    void load();
  }, [api, lessonId]);

  /** Sends one change; the API answers with the whole lesson. True when it succeeded. */
  async function send(request: Promise<LessonEditor>): Promise<boolean> {
    setMessage('');
    setBusy(true);
    try {
      setEditor(await request);
      return true;
    } catch (err) {
      setMessage(apiErrorMessage(t, err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    setMessage('');
    try {
      setGenerated(
        (await api.GET('/api/v1/authoring/lessons/{id}/generated', { params })).exercises,
      );
    } catch (err) {
      setMessage(apiErrorMessage(t, err));
    }
  }

  if (!editor) return message ? <p role="alert">{message}</p> : <p>{t('app.loading')}</p>;
  const { lesson } = editor;

  return (
    <>
      <Breadcrumbs {...editor.parents} />
      <PageTitle title={lesson.title} />
      <h1>
        <MixedText text={lesson.title} />
      </h1>
      <p>
        {t('lessonEditor.typeAndStatus', {
          type: t(`learn.lessonType.${lesson.type}`),
          status: t(`authoring.status.${lesson.status}`),
        })}{' '}
        <Link to={`/authoring/lessons/${lesson.id}/preview`}>{t('lessonEditor.preview')}</Link>
      </p>
      {message && <p role="alert">{message}</p>}

      <ItemPicker
        courseId={lesson.courseId}
        busy={busy}
        items={editor.items}
        plugin={plugins.has(lesson.plugin) ? plugins.get(lesson.plugin) : undefined}
        sectionLevel={lesson.sectionLevel}
        onChange={(itemIds) =>
          void send(api.PUT('/api/v1/authoring/lessons/{id}/items', { params, body: { itemIds } }))
        }
      />

      <ItemPicker
        refreshers
        courseId={lesson.courseId}
        busy={busy}
        items={editor.refreshers}
        plugin={plugins.has(lesson.plugin) ? plugins.get(lesson.plugin) : undefined}
        sectionLevel={lesson.sectionLevel}
        onChange={(itemIds) =>
          void send(
            api.PUT('/api/v1/authoring/lessons/{id}/refreshers', { params, body: { itemIds } }),
          )
        }
      />

      <Section aria-labelledby="lesson-exercises">
        <h2 id="lesson-exercises" ref={exercisesHeading} tabIndex={-1}>
          {t('lessonEditor.exercises')}
        </h2>
        {editor.exercises.length === 0 && <p>{t('lessonEditor.noExercises')}</p>}
        <ol>
          {editor.exercises.map((e) => (
            <li key={e.id}>
              <strong>{e.type}</strong> {t(`lessonEditor.origin.${e.origin}`)}{' '}
              <MixedText text={summary(e)} /> <DetachedPin exercise={e} />
              <Button
                variant="secondary"
                aria-label={t('lessonEditor.editEntry', { title: summary(e) })}
                onClick={() => open(e)}
              >
                {t('lessonEditor.edit')}
              </Button>
              <Button
                variant="secondary"
                aria-label={t('authoring.delete', { title: summary(e) })}
                onClick={() =>
                  window.confirm(t('lessonEditor.confirmRemove')) &&
                  void send(
                    api.DELETE('/api/v1/authoring/exercises/{id}', {
                      params: { path: { id: String(e.id) } },
                    }),
                    // The removed exercise's button is gone.
                  ).then((removed) => removed && exercisesHeading.current?.focus())
                }
              >
                {t('lessonEditor.remove')}
              </Button>
            </li>
          ))}
        </ol>
        {editing ? (
          <ExerciseForm
            key={opened}
            lessonId={lesson.id}
            type={editing.type}
            origin={editing.origin}
            exerciseId={editing.id}
            payload={editing.payload}
            original={editing.original}
            onSaved={(write) => {
              // Later saves edit what the first one created.
              setEditing(write.exercise);
              void load();
            }}
            onCancel={() => {
              setEditing(null);
              exercisesHeading.current?.focus();
            }}
          />
        ) : (
          <Form
            onSubmit={(event) => {
              event.preventDefault();
              open({ type: newType, origin: 'authored' });
            }}
          >
            <label>
              {t('authoring.type')}
              <select value={newType} onChange={(e) => setNewType(e.target.value)}>
                {exerciseTypeIds().map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </label>
            <Button variant="secondary" type="submit">
              {t('lessonEditor.write')}
            </Button>
          </Form>
        )}
      </Section>

      <Section aria-labelledby="lesson-generated">
        <h2 id="lesson-generated">{t('lessonEditor.generated')}</h2>
        <p>{t('lessonEditor.generatedHint')}</p>
        <Button variant="secondary" onClick={() => void generate()}>
          {t('lessonEditor.generate')}
        </Button>
        <StatusLine>{generated?.length === 0 && t('lessonEditor.noneGenerated')}</StatusLine>
        {generated && (
          <ol>
            {generated.map((e, i) => (
              <li key={i}>
                <strong>{e.type}</strong> <MixedText text={summary(e)} />{' '}
                <Button
                  variant="secondary"
                  aria-label={t('lessonEditor.pinEntry', { n: i + 1 })}
                  onClick={() =>
                    open({
                      type: e.type,
                      origin: 'pinned',
                      payload: e.payload,
                      original: e.payload,
                    })
                  }
                >
                  {t('lessonEditor.pin')}
                </Button>
              </li>
            ))}
          </ol>
        )}
      </Section>
    </>
  );
}
