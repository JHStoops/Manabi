import styled from '@emotion/styled';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../ui';

/** The primary "practice" link style, shared with the topic page (FR-245). */
export const Practice = styled(Button.withComponent(Link))`
  margin: ${({ theme }) => theme.spacing(2)} 0;
`;

/** FR-094: "practice this" starts a 10-exercise drill on the item; leaving it comes back here. */
export function PracticeLink({ itemKey }: { itemKey: string }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  return (
    <Practice to={`/drill/${encodeURIComponent(itemKey)}`} state={{ from: pathname }}>
      {t('drill.practice')}
    </Practice>
  );
}
