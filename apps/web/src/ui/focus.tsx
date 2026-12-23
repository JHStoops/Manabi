import styled from '@emotion/styled';

/**
 * WCAG 2.4.3: as a `ref`, gives an element the focus when it appears, such as the form a button
 * opened or the line that took a button's place.
 */
export const focusOnMount = (element: HTMLElement | null) => {
  element?.focus();
};

/**
 * WCAG 4.1.3: what an action came to. Screen readers announce changes to a live region that is
 * there already, so this stays mounted, empty when there is nothing to say. Errors go in an alert.
 */
const Status = styled.p`
  &:empty {
    margin: 0;
  }
`;
export function StatusLine({ children }: { children?: string | null | false }) {
  return <Status role="status">{children || null}</Status>;
}
