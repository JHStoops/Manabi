import { useTranslation } from 'react-i18next';
import type { EditorExercise } from '@manabi/core';

// #286, SDD section 6: a sentence pin whose sentence was archived or no longer uses its item.
// Sessions still serve it, so the author is told and can remove it. Text, not color alone,
// carries the mark (NFR-31).

/** The detached mark, for a pin marked detached; nothing otherwise. */
export function DetachedPin({ exercise }: { exercise: EditorExercise }) {
  const { t } = useTranslation();
  if (!exercise.detached) return null;
  return (
    <>
      <strong>{t('lessonEditor.detached')}</strong> {t('lessonEditor.detachedHint')}{' '}
    </>
  );
}
