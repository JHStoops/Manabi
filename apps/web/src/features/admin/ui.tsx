import styled from '@emotion/styled';

// Small shared pieces of the admin console screens.

export const Section = styled.section`
  margin-bottom: ${({ theme }) => theme.spacing(6)};
  overflow-x: auto;
`;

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
