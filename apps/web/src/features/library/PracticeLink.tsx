import styled from '@emotion/styled';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { pressable, primaryLedge, tapTarget } from '../../theme';

/** The primary "practice" link style, shared with the topic page (FR-245). */
export const Practice = styled(Link)`
  ${({ theme }) => tapTarget(theme)};
  ${({ theme }) => pressable(primaryLedge(theme))};
  display: inline-flex;
  align-items: center;
  margin: ${({ theme }) => theme.spacing(2)} 0;
  padding: 0 ${({ theme }) => theme.spacing(4)};
  border-radius: ${({ theme }) => theme.radii.medium};
  background: ${({ theme }) => theme.colors.primary};
  color: ${({ theme }) => theme.colors.primaryText};
  font-weight: bold;
  text-decoration: none;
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
