import { Fragment, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import styled from '@emotion/styled';
import type { DefineResult, Item, LanguagePlugin, Tile } from '@manabi/core';
import type { ApiClient } from '@manabi/api-client';
import { useApi, useSettings } from '../../state/session';
import { WordCard } from './WordCard';

const Text = styled.span<{ large: boolean }>`
  font-size: ${({ large }) => (large ? '1.25em' : '1em')};
`;

/** FR-093: a tappable word, marked without color by a dotted underline (NFR-31). */
const Word = styled.span`
  cursor: pointer;
  text-decoration: underline dotted;
  text-underline-offset: 0.25em;
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary};
  }
`;

/**
 * FR-093: a text is looked up once, when first tapped, and kept for the page's life (never per
 * tap). Failed lookups are dropped, so the next tap tries again.
 */
const lookups = new Map<string, Promise<DefineResult>>();
function lookUp(api: ApiClient, plugin: string, tiles: readonly Tile[]) {
  const key = JSON.stringify([plugin, tiles]);
  let found = lookups.get(key);
  if (!found) {
    found = api.POST('/api/v1/define', { body: { plugin, tiles: [...tiles] } });
    lookups.set(key, found);
    found.catch(() => lookups.delete(key));
  }
  return found;
}

/**
 * FR-140, SDD section 9: stored tiles as text, with `<ruby>` readings from the plugin's
 * `annotate` in the learner's furigana mode and at the learner's target text size. A plugin
 * without reading annotations (FR-241) gets none. FR-093 (#76): each tile is a button that opens
 * its word card, or its phrase's; `tappable` false (an unanswered exercise's answer) turns that off.
 */
export function AnnotatedText({
  plugin,
  tiles,
  learnedItems,
  tappable = true,
}: {
  plugin: LanguagePlugin;
  tiles: readonly Tile[];
  /** The learner's items at stage 4 or above. */
  learnedItems: Item[];
  tappable?: boolean;
}) {
  const { readingAnnotations, targetTextSize } = useSettings();
  const api = useApi();
  const [open, setOpen] = useState<number | null>(null);
  const [defined, setDefined] = useState<DefineResult>();
  const [failed, setFailed] = useState(false);
  const words = useRef<(HTMLSpanElement | null)[]>([]);

  const text = tiles.map((tile) => tile.surface).join('');
  const annotations = plugin.features.readingAnnotations
    ? plugin.annotate(tiles, learnedItems, readingAnnotations)
    : [];

  function tap(index: number) {
    setOpen(index);
    setFailed(false);
    lookUp(api, plugin.code, tiles).then(setDefined, () => setFailed(true));
  }
  function close() {
    words.current[open!]?.focus();
    setOpen(null);
  }

  // Annotations lie within one tile (the plugin annotates tile by tile).
  let offset = 0;
  const parts = tiles.map((tile, index) => {
    const start = offset;
    const end = (offset += tile.surface.length);
    const inner: ReactNode[] = [];
    let at = start;
    for (const a of annotations.filter((a) => a.start >= start && a.end <= end)) {
      if (a.start > at) inner.push(text.slice(at, a.start));
      inner.push(
        <ruby key={a.start}>
          {text.slice(a.start, a.end)}
          <rt>{a.value}</rt>
        </ruby>,
      );
      at = a.end;
    }
    inner.push(text.slice(at, end));
    if (!tappable) return <Fragment key={index}>{inner}</Fragment>;
    return (
      <Word
        key={index}
        ref={(el) => {
          words.current[index] = el;
        }}
        role="button"
        tabIndex={0}
        onClick={() => tap(index)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          // The lesson player's Enter (check or continue) must not fire too.
          event.preventDefault();
          event.stopPropagation();
          tap(index);
        }}
      >
        {inner}
      </Word>
    );
  });

  return (
    <Text lang={plugin.code} large={targetTextSize === 'large'}>
      {parts}
      {open !== null &&
        createPortal(
          <WordCard
            key={open}
            plugin={plugin}
            tiles={tiles}
            index={open}
            defined={defined}
            failed={failed}
            onClose={close}
          />,
          document.body,
        )}
    </Text>
  );
}
