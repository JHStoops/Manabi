import styled from '@emotion/styled';

/** A list of rows in a panel: what each one is on the left, what can be done with it on the right. */
export const Rows = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  > li {
    display: flex;
    align-items: center;
    gap: ${({ theme }) => theme.spacing(3)};
    padding: ${({ theme }) => theme.spacing(3)} 0;
    & + li {
      border-top: 1px solid ${({ theme }) => theme.colors.border};
    }
    > div {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    strong {
      font-weight: 600;
    }
    small {
      display: block;
      color: ${({ theme }) => theme.colors.textMuted};
      font-size: ${({ theme }) => theme.fontSizes.small};
    }
  }
`;
