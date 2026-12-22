import styled from '@emotion/styled';

// Small shared pieces of the admin console screens.

export const Section = styled.section`
  margin-bottom: ${({ theme }) => theme.spacing(6)};
  overflow-x: auto;
`;

/**
 * IF-03: for a section with a table, which scrolls sideways on a phone. Its rows do not always hold
 * a control to focus, so the section itself takes the focus and the arrow keys scroll it.
 */
export const scrollable = { tabIndex: 0 } as const;

export const Form = styled.form`
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: ${({ theme }) => theme.spacing(2)};
  margin-bottom: ${({ theme }) => theme.spacing(3)};

  label {
    display: flex;
    flex-direction: column;
    font-size: ${({ theme }) => theme.fontSizes.small};
  }
  input[type='file'] {
    min-height: 44px;
  }
`;
