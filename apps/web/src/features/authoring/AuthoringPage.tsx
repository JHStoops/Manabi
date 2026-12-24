import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PageTitle } from '../../state/pageTitle';
import { MixedText } from '../../ui';
import { Section } from '../admin/ui';
import { TOOLS } from './tools';
import { useCourses } from './useCourses';

const Links = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;

  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
`;

/**
 * Product Spec section 11 (Content editor), #520: the authoring home. The courses, each edited one
 * level at a time, and the tools that belong to no level.
 */
export default function AuthoringPage() {
  const { t } = useTranslation();
  const { courses, error } = useCourses();
  return (
    <>
      <PageTitle title={t('area.authoring')} />
      <h1>{t('area.authoring')}</h1>
      <Section aria-labelledby="authoring-courses">
        <h2 id="authoring-courses">{t('authoring.courses')}</h2>
        {error && <p role="alert">{error}</p>}
        {!courses && !error && <p>{t('app.loading')}</p>}
        <Links>
          {courses?.map((course) => (
            <li key={course.id}>
              <Link to={`/authoring/courses/${course.id}`}>
                <MixedText text={course.title} />
              </Link>
            </li>
          ))}
        </Links>
      </Section>
      <Section aria-labelledby="authoring-tools">
        <h2 id="authoring-tools">{t('authoring.tools')}</h2>
        <Links>
          {TOOLS.map((tool) => (
            <li key={tool}>
              <Link to={`/authoring/${tool}`}>{t(`authoring.${tool}.heading`)}</Link>
            </li>
          ))}
        </Links>
      </Section>
    </>
  );
}
