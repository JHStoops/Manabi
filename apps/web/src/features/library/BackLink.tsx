import type { ReactNode } from 'react';
import styled from '@emotion/styled';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { tapTarget } from '../../theme';

const Back = styled(Link)`
  ${({ theme }) => tapTarget(theme)};
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(1)};
  margin: -${({ theme }) => theme.spacing(2)} 0 ${({ theme }) => theme.spacing(1)} -6px;
  padding-right: ${({ theme }) => theme.spacing(2)};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizes.small};
  font-weight: 500;
  text-decoration: none;
  &:hover {
    color: ${({ theme }) => theme.colors.text};
  }
`;

/** IF-03: a page's link up to the one it belongs to, a 44 px tap target. */
export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Back to={to}>
      <ChevronLeft size={20} aria-hidden="true" />
      {children}
    </Back>
  );
}
