import { render, screen } from '@testing-library/react';
import { safeHref, WebLink } from './WebLink';

// #357: content URLs become links only when they are http(s).
describe('safeHref', () => {
  it.each(['https://tatoeba.org/en/sentences/show/1', 'http://example.com', 'HTTPS://example.com'])(
    'keeps %s',
    (url) => expect(safeHref(url)).toBe(url),
  );

  it.each([
    "javascript:fetch('/api/v1/me')",
    'JavaScript:alert(1)',
    ' javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'ftp://example.com',
    '//example.com',
    '/relative',
    '',
    null,
    undefined,
  ])('drops %j', (url) => expect(safeHref(url)).toBeUndefined());
});

describe('WebLink', () => {
  it('renders a link for an http(s) URL', () => {
    render(
      <WebLink href="https://tatoeba.org/en/sentences/show/1" rel="noreferrer">
        Tatoeba #1
      </WebLink>,
    );
    const link = screen.getByRole('link', { name: 'Tatoeba #1' });
    expect(link.getAttribute('href')).toBe('https://tatoeba.org/en/sentences/show/1');
    expect(link.getAttribute('rel')).toBe('noreferrer');
  });

  it.each(["javascript:alert('x')", null])('renders plain text for %j', (url) => {
    render(<WebLink href={url}>Tatoeba #1</WebLink>);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('Tatoeba #1').tagName).not.toBe('A');
  });
});
