import { useContext } from 'react';
import type { ReactNode } from 'react';
import styled from '@emotion/styled';
import { ActivePluginContext } from '../state/plugins';
import { visuallyHidden } from '../theme';

/** Text for screen readers only. */
export const VisuallyHidden = styled.span(visuallyHidden);

// A run starts and ends with a letter of another script than Latin and holds no Latin letter
// between, so the punctuation and spaces within a phrase stay with it.
const RUN =
  /((?!\p{Script=Latin})\p{L}(?:[^\p{Script=Latin}]*(?!\p{Script=Latin})[\p{L}\p{M}\p{N}])?)/u;

/** Whether `lang` is written in another script than Latin, so its words show by their letters. */
const ownScript = (lang: string) => new Intl.Locale(lang).maximize().script !== 'Latn';

/**
 * WCAG 3.1.2: English text with words of the course language in it, such as a lesson's title. The
 * words are marked with their language, so a screen reader changes voice for them. The language is
 * the active course's unless given.
 * shortcut: a language in Latin script can't be told from English by its letters, so its words
 * are not marked here; mark them where the data says which words they are.
 */
export function MixedText({ text, lang }: { text: string; lang?: string }): ReactNode {
  const active = useContext(ActivePluginContext)?.code;
  const code = lang ?? active;
  if (!code || !ownScript(code)) return text;
  // Splitting on a captured run leaves the runs at the odd places.
  return text.split(new RegExp(RUN, 'gu')).map((part, i) =>
    i % 2 ? (
      <span key={i} lang={code}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}
