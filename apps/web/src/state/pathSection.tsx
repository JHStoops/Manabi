import { createContext, useContext, useReducer } from 'react';
import type { Dispatch, ReactNode } from 'react';
import type { CoursePath } from '@manabi/core';

/**
 * FR-258: which section of a course's path the Learn page shows. It is mounted for as long as
 * the learner is signed in, so a choice survives a visit to another screen, and is not stored.
 */
export interface SectionChoice {
  /** The section the learner opened; null when they closed the open one. */
  shown: number | null;
  /** The section they were working on then. */
  current: number | null;
}

/** By course id. */
export type PathSectionState = Record<number, SectionChoice>;

export interface PathSectionAction extends SectionChoice {
  type: 'chosen';
  courseId: number;
}

export function pathSectionReducer(
  state: PathSectionState,
  { courseId, shown, current }: PathSectionAction,
): PathSectionState {
  return { ...state, [courseId]: { shown, current } };
}

/** The section the learner is working on: the first one not completed, or the last one. */
export function currentSectionId(path: CoursePath): number | null {
  const open = path.sections.find((section) =>
    section.units.some((unit) => unit.lessons.some((lesson) => lesson.state !== 'completed')),
  );
  return (open ?? path.sections.at(-1))?.id ?? null;
}

/**
 * The section to show: the learner's choice, or the one they are working on. A choice ends when
 * they move on to another section, so finishing one opens the next.
 */
export function shownSectionId(path: CoursePath, state: PathSectionState): number | null {
  const current = currentSectionId(path);
  const choice = state[path.course.id];
  return choice && choice.current === current ? choice.shown : current;
}

const PathSectionContext = createContext<PathSectionState | null>(null);
const PathSectionDispatchContext = createContext<Dispatch<PathSectionAction> | null>(null);

export function PathSectionProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(pathSectionReducer, {});
  return (
    <PathSectionContext.Provider value={state}>
      <PathSectionDispatchContext.Provider value={dispatch}>
        {children}
      </PathSectionDispatchContext.Provider>
    </PathSectionContext.Provider>
  );
}

export function usePathSection(): PathSectionState {
  const state = useContext(PathSectionContext);
  if (!state) throw new Error('usePathSection must be used inside PathSectionProvider');
  return state;
}

export function usePathSectionDispatch(): Dispatch<PathSectionAction> {
  const dispatch = useContext(PathSectionDispatchContext);
  if (!dispatch) throw new Error('usePathSectionDispatch must be used inside PathSectionProvider');
  return dispatch;
}
