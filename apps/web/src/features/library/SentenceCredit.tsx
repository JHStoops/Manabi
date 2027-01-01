import { useEffect, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { SentenceCredit as Credit } from '@manabi/core';
import { floating, tapTarget } from '../../theme';
import { WebLink } from '../../ui';

// Floats in the top-right corner of the example card, so its content flows around it. Callers put
// it first. Only the open one is raised, above the info buttons of the rows below.
const Wrap = styled.span<{ raised: boolean }>`
  position: relative;
  float: right;
  ${({ raised }) => (raised ? 'z-index: 10;' : '')}
`;

const InfoButton = styled.button`
  ${({ theme }) => tapTarget(theme)};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  background: none;
  color: ${({ theme }) => theme.colors.textMuted};
  cursor: pointer;
`;

const Popup = styled.div`
  position: absolute;
  top: 100%;
  right: 0;
  width: 18rem;
  max-width: calc(100vw - 2rem);
  padding: ${({ theme }) => theme.spacing(3)};
  ${({ theme }) => floating(theme)};
  font-size: ${({ theme }) => theme.fontSizes.small};
  font-weight: 400;
  text-align: left;
  p {
    margin: 0 0 ${({ theme }) => theme.spacing(2)};
    &:last-child {
      margin: 0;
    }
  }
`;

/**
 * shortcut: the credit data has no licence URL, so the Creative Commons names in the data
 * ("CC BY 2.0 FR", "CC0 1.0") are mapped to creativecommons.org; any other name stays plain
 * text. Store the URL with the attribution when another licence family appears.
 */
function licenceUrl(name: string): string | undefined {
  const cc = /^CC ([A-Z-]+) (\d\.\d)(?: ([A-Z]{2}))?$/.exec(name);
  if (cc?.[1] === 'BY' || cc?.[1] === 'BY-SA') {
    return `https://creativecommons.org/licenses/${cc[1].toLowerCase()}/${cc[2]}/${cc[3]?.toLowerCase() ?? ''}`;
  }
  return name === 'CC0 1.0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : undefined;
}

/**
 * FR-239, DR-11, NFR-62: the source credit of an imported sentence and its translation, behind
 * an info button in the corner of the example card: for each side "Tatoeba #123 by owner" linked
 * to the source sentence, its licence linked, and a mark when Manabi edited that side. Nothing
 * for an authored sentence.
 */
export function SentenceCredit({ credit }: { credit: Credit | null }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // A click or focus outside closes the overlay without moving focus.
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) =>
      !wrapRef.current?.contains(event.target as Node) && setOpen(false);
    document.addEventListener('mousedown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);

  if (!credit) return null;
  const source = t(`credit.sources.${credit.source}`, { defaultValue: credit.source });
  return (
    <Wrap
      ref={wrapRef}
      raised={open}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        event.stopPropagation(); // A word card behind must stay open.
        setOpen(false);
        buttonRef.current?.focus();
      }}
    >
      <InfoButton
        ref={buttonRef}
        type="button"
        aria-label={t('credit.show')}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Info size={18} aria-hidden="true" />
      </InfoButton>
      {open && (
        <Popup>
          {(['sentence', 'translation'] as const).map((side) => {
            const part = credit.attribution[side];
            const edited = side === 'sentence' ? credit.edited : credit.translationEdited;
            return (
              <p key={side}>
                <strong>{t(`credit.${side}`)}</strong>{' '}
                <WebLink href={part.url}>
                  {t('credit.line', {
                    source,
                    id: part.sourceId,
                    owner: part.owner ?? t('credit.contributors', { source }),
                  })}
                </WebLink>
                {' ('}
                <WebLink href={licenceUrl(part.licence)}>{part.licence}</WebLink>
                {')'}
                {edited && t('credit.edited')}
              </p>
            );
          })}
        </Popup>
      )}
    </Wrap>
  );
}
