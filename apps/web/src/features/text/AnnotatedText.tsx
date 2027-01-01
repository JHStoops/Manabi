import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import styled from '@emotion/styled';
import { tapTarget } from '../../theme';
import type { DefineResult, LanguagePlugin, Tile } from '@manabi/core';
import type { ApiClient } from '@manabi/api-client';
import { useApi, useSettings, useUserId } from '../../state/session';
import { WordCard } from './WordCard';

const Text = styled.span<{ large: boolean }>`
  font-size: ${({ large }) => (large ? '1.25em' : '1em')};
`;

/**
 * FR-093: a tappable word, marked without color by a dotted underline (NFR-31). A text of one
 * word (an item in a list) is a 44 px tap target (IF-03); words in running text are exempt. A
 * word right after another (no space in Japanese) gets a gap, so the two underlines stay apart.
 */
const Word = styled.span<{ single: boolean; adjacent: boolean }>`
  ${({ single, theme }) => single && tapTarget(theme)};
  ${({ single }) => single && 'display: inline-flex; align-items: center;'}
  /* shortcut: a word that wraps to a new line keeps its 0.2em indent, fix if owners notice it. */
  ${({ adjacent }) => adjacent && 'margin-inline-start: 0.2em;'}
  cursor: pointer;
  text-decoration: underline dotted;
  text-underline-offset: 0.25em;
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.primary};
  }
`;

/**
 * FR-093: a text is looked up once per signed-in user, when first tapped, and kept for the page's
 * life (never per tap). Failed lookups are dropped, so the next tap tries again.
 */
const lookups = new Map<string, Promise<DefineResult>>();
function lookUp(api: ApiClient, key: string, plugin: string, tiles: readonly Tile[]) {
  let found = lookups.get(key);
  if (!found) {
    found = api.POST('/api/v1/define', { body: { plugin, tiles: [...tiles] } });
    lookups.set(key, found);
    found.catch(() => lookups.delete(key));
  }
  return found;
}

/**
 * FR-140: the learner's learned kanji per course, shared by every text on a page. Kept for a
 * minute, so kanji learned in a lesson show without a reload. Failed loads are dropped.
 */
const learnedLoads = new Map<string, { at: number; load: Promise<string[]> }>();
const LEARNED_TTL_MS = 60_000;
function loadLearned(api: ApiClient, userId: number, courseId: number) {
  const key = `${userId}:${courseId}`;
  let found = learnedLoads.get(key);
  if (!found || Date.now() - found.at > LEARNED_TTL_MS) {
    const load = api
      .GET('/api/v1/items/learned', { params: { query: { courseId } } })
      .then((learned) => learned.keys);
    found = { at: Date.now(), load };
    learnedLoads.set(key, found);
    load.catch(() => learnedLoads.delete(key));
  }
  return found.load;
}

/** One word card is open at a time: opening another closes it. */
let closeOpenCard: (() => void) | null = null;

/**
 * Where each tile sits in `text` (stored tiles leave out punctuation, DR-12), or null when they
 * are not found in order: then the tiles alone are shown.
 */
function place(text: string | undefined, tiles: readonly Tile[]): number[] | null {
  if (text === undefined) return null;
  const at: number[] = [];
  let from = 0;
  for (const { surface } of tiles) {
    const found = text.indexOf(surface, from);
    if (found < 0) return null;
    at.push(found);
    from = found + surface.length;
  }
  return at;
}

/**
 * FR-140, SDD section 9: stored tiles as text, with `<ruby>` readings from the plugin's
 * `annotate` (or marks on its letters) in the learner's furigana mode and at the learner's target text size. A plugin
 * without reading annotations (FR-241) gets none. `text`, when given, is shown around the tiles,
 * so its punctuation stays. FR-093 (#76): each tile is a button that opens its word card, or its
 * phrase's.
 */
export function AnnotatedText({
  plugin,
  tiles,
  text,
  learnedKeys: given,
}: {
  plugin: LanguagePlugin;
  tiles: readonly Tile[];
  /** The stored text the tiles were cut from. */
  text?: string;
  /** Keys of the learner's items at stage 4 or above; loaded for the active course when left out. */
  learnedKeys?: readonly string[];
}) {
  const { readingAnnotations, targetTextSize, activeCourseId } = useSettings();
  const userId = useUserId();
  const api = useApi();
  const key = JSON.stringify([plugin.code, tiles]);
  // Card state belongs to the text it was opened on, so a page showing new text starts closed.
  const [open, setOpen] = useState<{ key: string; index: number } | null>(null);
  const [defined, setDefined] = useState<{ key: string; result: DefineResult }>();
  const [failed, setFailed] = useState(false);
  const words = useRef<(HTMLSpanElement | null)[]>([]);

  // Only "unlearned only" reads the learned keys; until they arrive, nothing counts as learned.
  const [loaded, setLoaded] = useState<string[]>([]);
  const needed = given === undefined && readingAnnotations === 'unlearned';
  useEffect(() => {
    if (needed && userId !== undefined && activeCourseId != null)
      loadLearned(api, userId, activeCourseId).then(setLoaded, () => undefined);
  }, [needed, api, userId, activeCourseId]);
  const learnedKeys = given ?? loaded;

  const joined = tiles.map((tile) => tile.surface).join('');
  const annotations = plugin.features.readingAnnotations
    ? plugin.annotate(tiles, learnedKeys, readingAnnotations)
    : [];

  function close(index: number) {
    words.current[index]?.focus();
    setOpen(null);
    closeOpenCard = null;
  }
  function tap(index: number) {
    closeOpenCard?.();
    closeOpenCard = () => setOpen(null);
    setOpen({ key, index });
    setFailed(false);
    lookUp(api, `${userId}:${key}`, plugin.code, tiles).then(
      (result) => setDefined({ key, result }),
      () => setFailed(true),
    );
  }

  const placed = place(text, tiles);
  const parts: ReactNode[] = [];
  let shown = 0; // how much of `text` is shown
  let offset = 0; // the tile's start in the tiles joined, where annotations count from
  tiles.forEach((tile, index) => {
    const adjacent = index > 0 && (!placed || placed[index] === shown);
    if (placed) {
      if (placed[index]! > shown) parts.push(text!.slice(shown, placed[index]));
      shown = placed[index]! + tile.surface.length;
    }
    const start = offset;
    const end = (offset += tile.surface.length);
    const inner: ReactNode[] = [];
    let at = start;
    // Annotations lie within one tile (the plugin annotates tile by tile).
    for (const a of annotations.filter((a) => a.start >= start && a.end <= end)) {
      if (a.start > at) inner.push(joined.slice(at, a.start));
      const span = joined.slice(a.start, a.end);
      // A mark belongs to its letter (a stress mark, the dots of ё), so it is plain text.
      inner.push(
        a.kind === 'mark' ? (
          `${span}${a.value}`.normalize('NFC')
        ) : (
          <ruby key={a.start}>
            {span}
            <rt>{a.value}</rt>
          </ruby>
        ),
      );
      at = a.end;
    }
    inner.push(joined.slice(at, end));
    parts.push(
      <Word
        key={index}
        ref={(el) => {
          words.current[index] = el;
        }}
        single={tiles.length === 1}
        adjacent={adjacent}
        role="button"
        aria-haspopup="dialog"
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
      </Word>,
    );
  });
  if (placed) parts.push(text!.slice(shown));

  const card = open?.key === key ? open : null;
  return (
    <Text lang={plugin.code} large={targetTextSize === 'large'}>
      {parts}
      {card !== null &&
        createPortal(
          <WordCard
            key={card.index}
            plugin={plugin}
            tiles={tiles}
            index={card.index}
            anchor={words.current[card.index]!}
            defined={defined?.key === key ? defined.result : undefined}
            failed={failed}
            onClose={() => close(card.index)}
          />,
          document.body,
        )}
    </Text>
  );
}
