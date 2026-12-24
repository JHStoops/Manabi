import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { PageTitle } from '../../state/pageTitle';
import { AnswerReportsInbox } from './AnswerReportsInbox';
import { Breadcrumbs } from './Breadcrumbs';
import { ItemEditor } from './ItemEditor';
import { PinsToReview } from './PinsToReview';
import { SentenceEditor } from './SentenceEditor';
import type { Tool } from './tools';
import { useCourses } from './useCourses';

/** One authoring tool on a page of its own (#520). */
export default function ToolPage({ tool }: { tool: Tool }) {
  const { t } = useTranslation();
  return (
    <>
      <PageTitle title={t(`authoring.${tool}.heading`)} />
      <Breadcrumbs />
      {tool === 'items' && <CourseTool Editor={ItemEditor} />}
      {tool === 'sentences' && <CourseTool Editor={SentenceEditor} />}
      {/* FR-229: reports from every course, oldest first. */}
      {tool === 'reports' && <AnswerReportsInbox />}
      {tool === 'pins' && <PinsToReview />}
    </>
  );
}

/** A tool that works on one course. The address names it, so a reload and a link keep it. */
function CourseTool({ Editor }: { Editor: (props: { courseId: number }) => JSX.Element }) {
  const { t } = useTranslation();
  const { courses, error } = useCourses();
  const [search, setSearch] = useSearchParams();
  if (!courses) return error ? <p role="alert">{error}</p> : <p>{t('app.loading')}</p>;
  const course = courses.find((c) => String(c.id) === search.get('course')) ?? courses[0];
  if (!course) return <p>{t('authoring.empty')}</p>;
  return (
    <>
      {courses.length > 1 && (
        <label>
          {t('authoring.course')}{' '}
          <select
            value={course.id}
            onChange={(e) => setSearch({ course: e.target.value }, { replace: true })}
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <Editor key={course.id} courseId={course.id} />
    </>
  );
}
