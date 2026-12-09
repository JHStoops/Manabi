import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import type { SentenceCredit as Credit } from '@manabi/core';
import { WebLink } from '../../ui';

const Small = styled.small`
  display: block;
  color: ${({ theme }) => theme.colors.textMuted};
`;

/**
 * FR-239, DR-11: the source credit of one side of an imported sentence, linked to the source
 * sentence: "Tatoeba #123 by owner (CC BY 2.0 FR)", or "by Tatoeba contributors" when it has
 * no owner, marked when Manabi edited that side. Nothing for an authored sentence.
 */
export function SentenceCredit(props: { credit: Credit | null; side: 'sentence' | 'translation' }) {
  const { t } = useTranslation();
  if (!props.credit) return null;
  const part = props.credit.attribution[props.side];
  const edited = props.side === 'sentence' ? props.credit.edited : props.credit.translationEdited;
  const source = t(`credit.sources.${props.credit.source}`, { defaultValue: props.credit.source });
  return (
    <Small>
      <WebLink href={part.url}>
        {t('credit.line', {
          source,
          id: part.sourceId,
          owner: part.owner ?? t('credit.contributors', { source }),
          licence: part.licence,
        })}
      </WebLink>
      {edited && t('credit.edited')}
    </Small>
  );
}
