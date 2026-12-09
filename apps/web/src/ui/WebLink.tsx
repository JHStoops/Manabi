import type { AnchorHTMLAttributes } from 'react';
import { WEB_URL_PATTERN } from '@manabi/core';

/**
 * #357: the URL if it is http(s), else undefined. Content URLs are validated on import, but a
 * row stored earlier, or a future bug, must never put a `javascript:` URL behind a click.
 */
export function safeHref(url: string | null | undefined): string | undefined {
  return url && WEB_URL_PATTERN.test(url) ? url : undefined;
}

/** A link to an outside page (credits, attributions): plain text when the URL is not http(s). */
export function WebLink({
  href,
  children,
  ...rest
}: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { href: string | null | undefined }) {
  const safe = safeHref(href);
  return safe ? (
    <a href={safe} {...rest}>
      {children}
    </a>
  ) : (
    <>{children}</>
  );
}
