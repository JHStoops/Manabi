import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import styled from '@emotion/styled';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { DefineResult, Item, LanguagePlugin, Tile } from '@manabi/core';
import { X } from 'lucide-react';
import { floating, tapTarget } from '../../theme';
import { AddToList } from '../library/AddToList';
import { SpeakerButtons } from '../audio/SpeakerButton';
import { SpeechContext, SpeechProvider } from '../audio/speech';

// FR-093 (#76): the card a tapped word or phrase opens, next to the tapped word, kept on screen, with speech buttons (FR-135).

const GAP = 8;
const MARGIN = 12;

const Panel = styled.div`
  position: fixed;
  z-index: 20;
  ${({ theme }) => floating(theme)};
  width: min(480px, calc(100vw - ${MARGIN * 2}px));
  padding: ${({ theme }) => theme.spacing(5)};
  border-radius: ${({ theme }) => theme.radii.large};
  /* WCAG 1.4.10: on a short or zoomed screen the card scrolls, its menu opening inside it. */
  @media (max-height: 480px) {
    max-height: calc(100dvh - ${MARGIN * 2}px);
    overflow-y: auto;
  }
  h2 {
    margin: 0;
    font-size: ${({ theme }) => theme.fontSizes.title};
  }
  p {
    margin: ${({ theme }) => theme.spacing(1)} 0;
  }
`;

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing(2)};
  align-items: center;
  button,
  a {
    ${({ theme }) => tapTarget(theme)};
  }
`;

const Close = styled.button`
  ${({ theme }) => tapTarget(theme)};
  float: right;
  display: grid;
  place-items: center;
  margin: -8px -8px 0 0;
  border: none;
  border-radius: 50%;
  background: none;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizes.title};
  cursor: pointer;
`;

/** The library page of an item, for the item types that have one. */
const LIBRARY_PAGES: Record<string, string> = {
  word: 'words',
  kanji: 'kanji',
  kana: 'kana',
  grammar: 'grammar',
};

/**
 * Whether word cards link to the library. The lesson player turns this off: leaving it would
 * abandon the session's answers.
 */
export const LibraryLinksContext = createContext(true);

/**
 * A word card: the item's term, reading and meaning as its plugin shows them, and a link to its
 * library page; for a tile with no known item, its base form and reading. A phrase's card lists
 * its words, each opening its own card (owner decision on #76).
 */
export function WordCard({
  plugin,
  tiles,
  index,
  anchor,
  defined,
  failed,
  onClose,
}: {
  plugin: LanguagePlugin;
  tiles: readonly Tile[];
  /** The tapped tile. */
  index: number;
  /** The tapped word, which the card stays beside. */
  anchor: HTMLElement;
  /** Undefined while loading. */
  defined: DefineResult | undefined;
  failed: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const panelRef = useRef<HTMLDivElement>(null);
  // A word of the phrase, picked from the phrase's card.
  const [word, setWord] = useState<number | null>(null);
  // Below the word, or above it when there is no room below; decided when the card opens and when
  // its content changes, not on scroll or resize, so the card does not jump.
  const [up, setUp] = useState(false);
  const above = useRef(false);
  // Fixed in viewport coordinates from the word's box, so it follows scrolling (of the page or an
  // inner container) and reflow; growing upward from the word's top, it never covers the word.
  const place = useCallback(() => {
    const el = panelRef.current!;
    const rect = anchor.getBoundingClientRect();
    const { innerHeight, innerWidth } = window;
    const wide = document.documentElement.clientWidth || innerWidth;
    el.style.left = `${Math.max(MARGIN, Math.min(rect.left, wide - el.offsetWidth - MARGIN))}px`;
    el.style.top = above.current
      ? ''
      : `${Math.max(MARGIN, Math.min(rect.bottom + GAP, innerHeight - el.offsetHeight - MARGIN))}px`;
    el.style.bottom = above.current ? `${innerHeight - rect.top + GAP}px` : '';
  }, [anchor]);
  useLayoutEffect(() => {
    const { bottom, top } = anchor.getBoundingClientRect();
    const h = panelRef.current!.offsetHeight;
    const room = window.innerHeight - bottom - GAP - h >= 0;
    above.current = !room && top - GAP - h >= 0;
    setUp(above.current);
    place();
  }, [anchor, place, defined, failed, word]);
  useEffect(() => {
    // Capture, so a scrolling container inside the page counts too.
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    // The card's height changes without a render (a message shown, voices loaded).
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    observer?.observe(panelRef.current!);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      observer?.disconnect();
    };
  }, [place]);
  const closeRef = useRef<HTMLButtonElement>(null);
  const links = useContext(LibraryLinksContext);
  // Escape closes the card wherever focus is (the card does not trap it).
  const latestClose = useRef(onClose);
  latestClose.current = onClose;
  useEffect(() => {
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && latestClose.current();
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, []);
  useEffect(() => closeRef.current?.focus(), [word]);
  const phrase =
    word === null ? defined?.phrases.find((p) => p.start <= index && index < p.end) : undefined;

  const show = (item: Item | null, tile: Tile | undefined) => {
    const fields = item ? plugin.teachingCard(item, item.levelCode ?? '') : null;
    const term = fields?.term ?? tile?.base ?? '';
    const reading = fields
      ? fields.reading
      : tile && tile.reading !== tile.base
        ? tile.reading
        : null;
    const page = links && item && LIBRARY_PAGES[item.type];
    return (
      <>
        <h2 lang={plugin.code}>{term}</h2>
        {reading && reading !== term && <p lang={plugin.code}>{reading}</p>}
        {(fields || tile) && (
          <SpeakerButtons
            reading={fields?.spoken ?? tile!.reading}
            what="word"
            owner={item ? { type: 'item', id: item.id } : null}
          />
        )}
        <p>{fields?.meaning ?? t('wordCard.unknown')}</p>
        {item && (
          <Row>
            {page && (
              <Link to={`/library/${page}/${encodeURIComponent(item.key)}`}>
                {t('wordCard.open')}
              </Link>
            )}
            {/* FR-250: the menu opens upward only when the card sits above the word. */}
            <AddToList itemKey={item.key} label={term} up={up} />
          </Row>
        )}
      </>
    );
  };

  let body;
  if (failed) body = <p role="alert">{t('wordCard.failed')}</p>;
  else if (!defined) body = <p>{t('app.loading')}</p>;
  else if (phrase) {
    body = (
      <>
        {show(phrase.item, undefined)}
        <p>{t('wordCard.words')}</p>
        <Row lang={plugin.code}>
          {tiles.slice(phrase.start, phrase.end).map((tile, i) => (
            <button key={i} type="button" onClick={() => setWord(phrase.start + i)}>
              {tile.surface}
            </button>
          ))}
        </Row>
      </>
    );
  } else {
    const at = word ?? index;
    body = show(defined.tiles[at] ?? null, tiles[at]);
  }

  const panel = (
    <Panel ref={panelRef} role="dialog" aria-label={t('wordCard.label')}>
      <Close ref={closeRef} type="button" aria-label={t('wordCard.close')} onClick={onClose}>
        <X size={22} aria-hidden="true" />
      </Close>
      {body}
    </Panel>
  );
  // Pages with speech already provide it; the rest get it here.
  return useContext(SpeechContext) ? (
    panel
  ) : (
    <SpeechProvider locale={plugin.ttsVoice.locale}>{panel}</SpeechProvider>
  );
}
