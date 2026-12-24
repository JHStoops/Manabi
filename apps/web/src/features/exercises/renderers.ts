import {
  CHOICE_TYPE,
  CONJUGATE_TYPE,
  DICTATION_TYPE,
  DRAW_MEMORY_TYPE,
  FILL_BLANK_TYPE,
  LISTEN_CHOOSE_TYPE,
  MATCH_PAIRS_TYPE,
  PICK_PART_TYPE,
  READING_IN_CONTEXT_TYPE,
  REORDER_TYPE,
  STROKE_TRACE_TYPE,
  TYPED_ANSWER_TYPE,
  WORD_BANK_TYPE,
} from '@manabi/core';
import { registerExerciseRenderer } from './registry';

// Every exercise renderer the app registers, one line per type id. Imported once by main.tsx.
registerExerciseRenderer(CHOICE_TYPE, () => import('./ChoiceRenderer'));
registerExerciseRenderer(MATCH_PAIRS_TYPE, () => import('./MatchPairsRenderer'));
registerExerciseRenderer(TYPED_ANSWER_TYPE, () => import('./TypedAnswerRenderer'));
registerExerciseRenderer(WORD_BANK_TYPE, () => import('./WordBankRenderer'));
registerExerciseRenderer(FILL_BLANK_TYPE, () => import('./FillBlankRenderer'));
registerExerciseRenderer(REORDER_TYPE, () => import('./ReorderRenderer'));
registerExerciseRenderer(READING_IN_CONTEXT_TYPE, () => import('./ReadingInContextRenderer'));
registerExerciseRenderer(CONJUGATE_TYPE, () => import('./ConjugateRenderer'));
registerExerciseRenderer(PICK_PART_TYPE, () => import('./PickPartRenderer'));
registerExerciseRenderer(STROKE_TRACE_TYPE, () => import('./StrokeTraceRenderer'));
registerExerciseRenderer(DRAW_MEMORY_TYPE, () => import('./DrawMemoryRenderer'));
registerExerciseRenderer(LISTEN_CHOOSE_TYPE, () => import('./ListenChooseRenderer'));
registerExerciseRenderer(DICTATION_TYPE, () => import('./DictationRenderer'));
