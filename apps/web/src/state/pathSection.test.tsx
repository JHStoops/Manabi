import type { CoursePath } from '@manabi/core';
import { currentSectionId, pathSectionReducer, shownSectionId } from './pathSection';

// FR-258: which section of the path shows. Only the ids and lesson states matter here.
const path = (...states: string[]) =>
  ({
    course: { id: 1 },
    sections: states.map((state, i) => ({ id: i + 1, units: [{ lessons: [{ state }] }] })),
  }) as unknown as CoursePath;

describe('the shown section', () => {
  it('is the first one not completed, the last of a completed course, or none', () => {
    expect(currentSectionId(path('completed', 'available', 'locked'))).toBe(2);
    expect(currentSectionId(path('completed', 'completed'))).toBe(2);
    expect(currentSectionId(path())).toBeNull();
  });

  it('is the choice, kept per course, until the current section changes', () => {
    const chosen = { type: 'chosen', courseId: 1, shown: 3, current: 2 } as const;
    const other = { ...chosen, courseId: 9, shown: 7 };
    const state = pathSectionReducer(pathSectionReducer({}, chosen), other);
    expect(shownSectionId(path('completed', 'available', 'locked'), state)).toBe(3);
    expect(shownSectionId(path('available', 'locked', 'locked'), state)).toBe(1);
    const closed = pathSectionReducer(state, { ...chosen, shown: null });
    expect(shownSectionId(path('completed', 'available', 'locked'), closed)).toBeNull();
  });
});
