import styled from '@emotion/styled';
import { panel, tapTarget } from '../../theme';

// The Library's shared page pieces: an item's page is a header, a row of actions and one panel
// per section (Product Spec sections 5, 6 and 8).

/** An item's page, at a readable width. */
export const ItemPage = styled.article`
  max-width: 760px;
  margin: 0 auto;
  /* NFR: no horizontal scroll at 360 px; long meanings and readings wrap. */
  overflow-wrap: anywhere;
  section {
    position: relative; /* for the credit button of an example (FR-239) */
    ${({ theme }) => panel(theme)};
    margin-top: ${({ theme }) => theme.spacing(4)};
    padding: ${({ theme }) => theme.spacing(4)};
    @media (min-width: 768px) {
      padding: ${({ theme }) => theme.spacing(5)};
    }
    > :last-child {
      margin-bottom: 0;
    }
  }
  h2 {
    margin: 0 0 ${({ theme }) => theme.spacing(3)};
    font-size: 1.125rem;
  }
  h3 {
    margin: 0 0 ${({ theme }) => theme.spacing(1)};
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
    font-weight: 500;
  }
  section ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
`;

/** An item page with two columns where there is room: what the item is, and where it is used. */
export const Split = styled.div`
  @media (min-width: 1000px) {
    display: grid;
    grid-template-columns: 360px minmax(0, 1fr);
    gap: ${({ theme }) => theme.spacing(5)};
    align-items: start;
  }
`;

/** The word and its speech buttons on one line, wrapping on a narrow screen. */
export const TitleRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(2)} ${({ theme }) => theme.spacing(3)};
`;

export const Header = styled.header`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing(3)} ${({ theme }) => theme.spacing(5)};
  h1,
  p {
    margin: 0;
  }
  p {
    margin-top: ${({ theme }) => theme.spacing(1)};
    color: ${({ theme }) => theme.colors.textMuted};
  }
  > div {
    flex: 1 1 12rem;
    min-width: 0;
  }
`;

/** A character as the page's subject. */
export const Glyph = styled.span`
  ${({ theme }) => panel(theme)};
  display: grid;
  place-items: center;
  min-width: 112px;
  height: 112px;
  padding: 0 ${({ theme }) => theme.spacing(3)};
  font-size: 4.5rem;
  line-height: 1;
`;

/** What can be done with the item: practise, add to a list, reset or retire. */
export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(2)};
  margin: ${({ theme }) => theme.spacing(4)} 0;
`;

/** Items as chips that open them. IF-03: each is a 44 px tap target. */
export const Chips = styled.ul`
  && {
    display: flex;
    flex-wrap: wrap;
    gap: ${({ theme }) => theme.spacing(2)};
  }
  li {
    ${({ theme }) => tapTarget(theme)};
    display: inline-flex;
    align-items: center;
    gap: ${({ theme }) => theme.spacing(1)};
    padding: 0 ${({ theme }) => theme.spacing(3)};
    border: 1px solid ${({ theme }) => theme.colors.border};
    border-radius: ${({ theme }) => theme.radii.medium};
  }
  a {
    ${({ theme }) => tapTarget(theme)};
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
`;

/** Rows in a section's panel, one per word or sentence, with a line between them. */
export const Lines = styled.ul`
  > li {
    position: relative; /* for the credit button of an example (FR-239) */
    padding: ${({ theme }) => theme.spacing(3)} 0;
    &:first-of-type {
      padding-top: 0;
    }
    & + li {
      border-top: 1px solid ${({ theme }) => theme.colors.border};
    }
  }
  p {
    margin: ${({ theme }) => theme.spacing(1)} 0;
  }
`;

/** A word in a list: its text on the left, its buttons on the right. */
export const WordLine = styled.li`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(3)};
  > div:first-of-type {
    flex: 1;
    min-width: 0;
  }
  small {
    display: block;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
  }
`;

/** Panel rows that each open something: the grammar points and the stories. */
export const LinkRows = styled.ul`
  ${({ theme }) => panel(theme)};
  list-style: none;
  margin: 0 0 ${({ theme }) => theme.spacing(6)};
  padding: 0;
  overflow: hidden;
  li + li {
    border-top: 1px solid ${({ theme }) => theme.colors.border};
  }
  small,
  em {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: ${({ theme }) => theme.fontSizes.small};
    font-style: normal;
  }
  svg {
    flex: none;
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;
