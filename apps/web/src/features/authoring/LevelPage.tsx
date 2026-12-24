import styled from '@emotion/styled';
import type { TFunction } from 'i18next';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import type { ApiClient } from '@manabi/api-client';
import { lessonTypeSchema } from '@manabi/core';
import type {
  CourseLevel,
  LessonType,
  PublishStatus,
  SectionLevel,
  UnitLevel,
  UpdateUnitRequest,
} from '@manabi/core';
import { PageTitle } from '../../state/pageTitle';
import { useApi } from '../../state/session';
import { Button, focusOnMount, MixedText } from '../../ui';
import { Form, Section } from '../admin/ui';
import { apiErrorMessage } from '../auth/ui';
import { Breadcrumbs } from './Breadcrumbs';
import type { Parents } from './Breadcrumbs';

// FR-220, FR-225, #520, Product Spec section 11 (Content editor): one level of a course on a page.
// A course page lists its sections, a section page its units and a unit page its lessons. The rows
// can be added, renamed, published, deleted and reordered by drag or with the move buttons (the
// keyboard alternative), and each row's title opens the level below.

/** What a page lists. */
type Kind = 'sections' | 'units' | 'lessons';

interface RowView {
  id: number;
  title: string;
  detail: string;
  status?: PublishStatus;
}

interface View {
  title: string;
  parents: Parents;
  rows: RowView[];
}

/** One kind of page: where its level comes from, how it reads, and how a row is added. */
interface LevelConfig<Level> {
  rows: Kind;
  load: (api: ApiClient, id: number) => Promise<Level>;
  view: (level: Level, t: TFunction) => View;
  /** The third field of the add form, besides the key and the title. */
  extra?: 'type' | 'level';
  add: (
    api: ApiClient,
    id: number,
    row: { slug: string; title: string; extra: string },
  ) => Promise<Level>;
}

const path = (id: number) => ({ path: { id: String(id) } });

const course: LevelConfig<CourseLevel> = {
  rows: 'sections',
  load: (api, id) => api.GET('/api/v1/authoring/courses/{id}', { params: path(id) }),
  view: (level, t) => ({
    title: level.course.title,
    parents: {},
    rows: level.sections.map(({ id, title, levelCode, unitCount }) => ({
      id,
      title,
      detail: `${levelCode} · ${t('authoring.unitCount', { count: unitCount })}`,
    })),
  }),
  extra: 'level',
  add: (api, id, { slug, title, extra }) =>
    api.POST('/api/v1/authoring/courses/{id}/sections', {
      params: path(id),
      body: { slug, title, levelCode: extra },
    }),
};

const section: LevelConfig<SectionLevel> = {
  rows: 'units',
  load: (api, id) => api.GET('/api/v1/authoring/sections/{id}', { params: path(id) }),
  view: (level, t) => ({
    title: level.section.title,
    parents: { course: level.course },
    rows: level.units.map(({ id, title, status, lessonCount }) => ({
      id,
      title,
      status,
      detail: t('authoring.lessonCount', { count: lessonCount }),
    })),
  }),
  add: (api, id, { slug, title }) =>
    api.POST('/api/v1/authoring/units', { body: { sectionId: id, slug, title } }),
};

const unit: LevelConfig<UnitLevel> = {
  rows: 'lessons',
  load: (api, id) => api.GET('/api/v1/authoring/units/{id}', { params: path(id) }),
  view: (level, t) => ({
    title: level.unit.title,
    parents: { course: level.course, section: level.section },
    rows: level.lessons.map(({ id, title, status, type }) => ({
      id,
      title,
      status,
      detail: t(`learn.lessonType.${type}`),
    })),
  }),
  extra: 'type',
  add: (api, id, { slug, title, extra }) =>
    api.POST('/api/v1/authoring/lessons', {
      body: { unitId: id, slug, title, type: extra as LessonType },
    }),
};

/** The page of one course, section or unit; the address says which. */
export default function LevelPage({ of }: { of: 'course' | 'section' | 'unit' }) {
  const { id = '' } = useParams();
  // The key starts each level afresh: a late answer for the last one never shows here (#378).
  const props = { key: `${of}-${id}`, id: Number(id) };
  if (of === 'course') return <LevelEditor {...props} config={course} />;
  if (of === 'section') return <LevelEditor {...props} config={section} />;
  return <LevelEditor {...props} config={unit} />;
}

const List = styled.ol`
  margin: 0;
  padding: 0;
  list-style: none;
`;

const Row = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(1)} ${({ theme }) => theme.spacing(2)};
  padding: ${({ theme }) => theme.spacing(2)} 0;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    font-weight: bold;
  }
`;

function LevelEditor<Level>({ id, config }: { id: number; config: LevelConfig<Level> }) {
  const { t } = useTranslation();
  const api = useApi();
  const [level, setLevel] = useState<Level | null>(null);
  const [message, setMessage] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const dragging = useRef<number | null>(null);

  useEffect(() => {
    config.load(api, id).then(setLevel, (err: unknown) => setMessage(apiErrorMessage(t, err)));
  }, [api, t, id, config]);

  /** Sends one change; the API answers with the changed level. True when it succeeded. */
  async function send(request: Promise<Level>): Promise<boolean> {
    setMessage('');
    try {
      setLevel(await request);
      return true;
    } catch (err) {
      setMessage(apiErrorMessage(t, err));
      return false;
    }
  }

  // The answer to a write on a row is the level that lists it, which is this page's.
  const patch = (row: number, body: UpdateUnitRequest) =>
    send(
      api.PATCH(`/api/v1/authoring/${config.rows}/{id}`, {
        params: path(row),
        body,
      }) as Promise<Level>,
    );
  async function remove({ id: row, title }: RowView) {
    if (!window.confirm(t('authoring.confirmDelete', { title }))) return;
    const request = api.DELETE(`/api/v1/authoring/${config.rows}/{id}`, { params: path(row) });
    // The deleted row's buttons are gone; the heading keeps the focus on the page.
    if (await send(request as Promise<Level>)) heading.current?.focus();
  }

  if (!level) {
    return (
      <>
        <Breadcrumbs />
        {message ? <p role="alert">{message}</p> : <p>{t('app.loading')}</p>}
      </>
    );
  }

  const { title, parents, rows } = config.view(level, t);
  return (
    <>
      <PageTitle title={title} />
      <Breadcrumbs {...parents} />
      <h1 ref={heading} tabIndex={-1}>
        <MixedText text={title} />
      </h1>
      {message && <p role="alert">{message}</p>}
      <Section aria-labelledby="authoring-rows">
        <h2 id="authoring-rows">{t(`authoring.${config.rows}`)}</h2>
        <p>{t(rows.length > 0 ? 'authoring.dragHint' : 'authoring.empty')}</p>
        <List aria-labelledby="authoring-rows">
          {rows.map((row, index) => (
            <Row
              key={row.id}
              draggable
              aria-label={row.title}
              onDragStart={() => (dragging.current = row.id)}
              onDragEnd={() => (dragging.current = null)}
              onDragOver={(e) => dragging.current !== null && e.preventDefault()}
              onDrop={() => {
                const moved = dragging.current;
                dragging.current = null;
                if (moved !== null && moved !== row.id) void patch(moved, { position: index });
              }}
            >
              <RowContent
                row={row}
                to={`/authoring/${config.rows}/${row.id}`}
                index={index}
                last={index === rows.length - 1}
                patch={(body) => patch(row.id, body)}
                remove={() => void remove(row)}
              />
            </Row>
          ))}
        </List>
        <AddForm
          label={t(`authoring.add.${config.rows}`)}
          extra={config.extra}
          onAdd={(row) => send(config.add(api, id, row))}
        />
      </Section>
    </>
  );
}

/** One section, unit or lesson: its title, which opens it, its status and its actions. */
function RowContent(props: {
  row: RowView;
  to: string;
  index: number;
  last: boolean;
  patch: (body: UpdateUnitRequest) => Promise<boolean>;
  remove: () => void;
}) {
  const { t } = useTranslation();
  const { index, last, patch } = props;
  const { title, detail, status } = props.row;
  const [renaming, setRenaming] = useState(false);
  const [newTitle, setNewTitle] = useState(title);
  // WCAG 2.4.3: Rename puts the focus in the title field; closing the form gives it back.
  const renameButton = useRef<HTMLButtonElement>(null);
  const closeRename = () => {
    setRenaming(false);
    renameButton.current?.focus();
  };

  async function rename(event: FormEvent) {
    event.preventDefault();
    if (await patch({ title: newTitle })) closeRename();
  }

  return (
    <>
      {renaming ? (
        <Form onSubmit={rename}>
          <label>
            {t('authoring.title')}
            <input
              ref={focusOnMount}
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
          </label>
          <Button variant="secondary" type="submit">
            {t('authoring.save')}
          </Button>
          <Button variant="secondary" type="button" onClick={closeRename}>
            {t('authoring.cancel')}
          </Button>
        </Form>
      ) : (
        // Not draggable itself, so dragging the title drags the row.
        <Link to={props.to} draggable={false}>
          <MixedText text={title} />
        </Link>
      )}
      <span>{detail}</span>
      {status && (
        <>
          <span>{t(`authoring.status.${status}`)}</span>
          <Button
            variant="secondary"
            onClick={() => patch({ status: status === 'draft' ? 'published' : 'draft' })}
          >
            {t(status === 'draft' ? 'authoring.publish' : 'authoring.unpublish')}
          </Button>
        </>
      )}
      <Button
        variant="secondary"
        aria-label={t('authoring.moveUp', { title })}
        aria-disabled={index === 0}
        onClick={() => index > 0 && patch({ position: index - 1 })}
      >
        {t('authoring.up')}
      </Button>
      <Button
        variant="secondary"
        aria-label={t('authoring.moveDown', { title })}
        aria-disabled={last}
        onClick={() => !last && patch({ position: index + 1 })}
      >
        {t('authoring.down')}
      </Button>
      <Button
        variant="secondary"
        ref={renameButton}
        aria-label={t('authoring.rename', { title })}
        onClick={() => setRenaming(true)}
      >
        {t('authoring.renameShort')}
      </Button>
      <Button
        variant="secondary"
        aria-label={t('authoring.delete', { title })}
        onClick={props.remove}
      >
        {t('authoring.deleteShort')}
      </Button>
    </>
  );
}

/** Adds a row: its key slug and title, plus the lesson type or section level. */
function AddForm({
  label,
  extra: kind,
  onAdd,
}: {
  label: string;
  extra?: 'type' | 'level';
  onAdd: (row: { slug: string; title: string; extra: string }) => Promise<boolean>;
}) {
  const { t } = useTranslation();
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [extra, setExtra] = useState(kind === 'type' ? 'vocabulary' : '');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await onAdd({ slug, title, extra })) {
      setSlug('');
      setTitle('');
    }
  }

  return (
    <Form onSubmit={submit} aria-label={label}>
      <label>
        {t('authoring.slug')}
        <input
          required
          pattern="[a-z0-9][a-z0-9\-]*"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
        />
      </label>
      <label>
        {t('authoring.title')}
        <input required value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      {kind === 'type' && (
        <label>
          {t('authoring.type')}
          <select value={extra} onChange={(e) => setExtra(e.target.value)}>
            {lessonTypeSchema.options.map((type) => (
              <option key={type} value={type}>
                {t(`learn.lessonType.${type}`)}
              </option>
            ))}
          </select>
        </label>
      )}
      {kind === 'level' && (
        <label>
          {t('authoring.level')}
          <input required value={extra} onChange={(e) => setExtra(e.target.value)} />
        </label>
      )}
      <Button variant="secondary" type="submit">
        {label}
      </Button>
    </Form>
  );
}
