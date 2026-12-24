import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { MixedText } from '../../ui';

/** A level above the page: the course, section or unit it is in. */
type Parent = { id: number; title: string };
export type Parents = Partial<Record<'course' | 'section' | 'unit', Parent>>;

const Trail = styled.ol`
  display: flex;
  flex-wrap: wrap;
  gap: 0 ${({ theme }) => theme.spacing(2)};
  margin: 0;
  padding: 0;
  list-style: none;

  li + li::before {
    content: '/' / '';
    margin-right: ${({ theme }) => theme.spacing(2)};
  }
  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
`;

/** The way back up from an authoring page: its parents, from the authoring home down. */
export function Breadcrumbs({ course, section, unit }: Parents) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('authoring.breadcrumbs')}>
      <Trail>
        <li>
          <Link to="/authoring">{t('area.authoring')}</Link>
        </li>
        {Object.entries({ courses: course, sections: section, units: unit }).map(
          ([kind, parent]) =>
            parent && (
              <li key={kind}>
                <Link to={`/authoring/${kind}/${parent.id}`}>
                  <MixedText text={parent.title} />
                </Link>
              </li>
            ),
        )}
      </Trail>
    </nav>
  );
}
