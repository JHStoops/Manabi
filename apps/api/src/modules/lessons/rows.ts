/**
 * Row types for lesson progress and lesson sessions (migration 0003, SDD section 5).
 * int8 comes back as number, timestamptz as Date, jsonb parsed.
 */

/** A row exists once the lesson has been completed at least once (FR-020, FR-021). */
export interface LessonProgressRow {
  user_id: number;
  lesson_id: number;
  completed_at: Date;
  /** Whole percentage, 0 to 100. */
  best_accuracy: number;
  times_completed: number;
}

/** FR-050: resumable until expires_at. `state` is validated by Zod in @manabi/core. */
export interface LessonSessionRow {
  id: number;
  user_id: number;
  /**
   * Exactly one of lesson_id, unit_id, item_id, topic_id, course_id, study_list_id and story_id is set:
   * unit_id for a unit test-out or challenge (FR-024, FR-057), item_id for a drill (FR-094),
   * topic_id for a topic session (FR-245), course_id (with practice_mode) for a practice mode
   * session (FR-246), study_list_id for a study list session (FR-250), story_id for a story's questions (FR-253).
   */
  lesson_id: number | null;
  unit_id: number | null;
  item_id: number | null;
  topic_id: number | null;
  course_id: number | null;
  /** FR-246: the plugin's mode id, set with course_id; FR-248: `component:<component>`. */
  practice_mode: string | null;
  study_list_id: number | null;
  story_id: number | null;
  state: { [key: string]: unknown };
  created_at: Date;
  updated_at: Date;
  expires_at: Date;
}
