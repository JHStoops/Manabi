import { createContext, useContext, useEffect, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { DefineResult, Item, LanguagePlugin, Tile } from '@manabi/core';
import { X } from 'lucide-react';
import { floating, tapTarget } from '../../theme';
import { AddToList } from '../library/AddToList';

// FR-093 (#76): the card a tapped word or phrase opens, over the bottom of the screen.

const Panel = styled.div`
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  ${({ theme }) => floating(theme)};
  width: min(480px, calc(100% - ${({ theme }) => theme.spacing(6)}));
  margin: 0 auto max(${({ theme }) => theme.spacing(4)}, env(safe-area-inset-bottom));
  padding: ${({ theme }) => theme.spacing(5)};
  border-radius: ${({ theme }) => theme.radii.large};
  /* WCAG 1.4.10: on a short or zoomed screen the card scrolls, its menu opening inside it. */
  @media (max-height: 480px) {
    max-height: calc(100dvh - ${({ theme }) => theme.spacing(8)});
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
  defined,
  failed,
  onClose,
}: {
  plugin: LanguagePlugin;
  tiles: readonly Tile[];
  /** The tapped tile. */
  index: number;
  /** Undefined while loading. */
  defined: DefineResult | undefined;
  failed: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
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
  // A word of the phrase, picked from the phrase's card.
  const [word, setWord] = useState<number | null>(null);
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
        <p>{fields?.meaning ?? t('wordCard.unknown')}</p>
        {item && (
          <Row>
            {page && (
              <Link to={`/library/${page}/${encodeURIComponent(item.key)}`}>
                {t('wordCard.open')}
              </Link>
            )}
            {/* FR-250: the card sits at the bottom of the screen, so the menu opens upward. */}
            <AddToList itemKey={item.key} label={term} up />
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

  return (
    <Panel role="dialog" aria-label={t('wordCard.label')}>
      <Close ref={closeRef} type="button" aria-label={t('wordCard.close')} onClick={onClose}>
        <X size={22} aria-hidden="true" />
      </Close>
      {body}
    </Panel>
  );
}
