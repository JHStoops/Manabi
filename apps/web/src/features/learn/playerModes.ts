import type { ApiClient } from '@manabi/api-client';
import type { PlayerSession } from './lessonPlayer';

/** What the address and the link to the player say. */
interface PlayerAddress {
  /** The route's own parameters. */
  params: Readonly<Record<string, string | undefined>>;
  search: URLSearchParams;
  /** The learner's selected course, if any (#639). */
  activeCourseId: number | null;
  /** The page the learner came from, when its link said so. */
  from?: string;
}

/** One kind of session the player plays. */
interface PlayerMode {
  /**
   * Starts it. FR-050: starting again within 24 hours (a test-out: an hour, FR-260) resumes the
   * same server session; leaving keeps it.
   */
  start: (api: ApiClient, address: Omit<PlayerAddress, 'from'>) => Promise<PlayerSession>;
  /** Where leaving goes. */
  exit: (address: PlayerAddress) => string;
  /** Leaving takes the player's place in the history. */
  exitReplaces?: true;
}

const id = (value: string | undefined) => ({ path: { id: value ?? '' } });
const key = (value: string | undefined) => ({ path: { key: value ?? '' } });
const body = {};
/** Leaving goes back where the session was started, or to `page`. */
const back =
  (page: string): PlayerMode['exit'] =>
  ({ from }) =>
    from ?? page;

/** Every kind of session the lesson player plays (#613); each has its own route in `App`. */
export const playerModes = {
  /** FR-046: a lesson, at /lesson/:lessonId. */
  lesson: {
    start: (api, { params }) =>
      api.POST('/api/v1/lessons/{id}/sessions', { params: id(params.lessonId), body }),
    exit: () => '/learn',
  },
  /** FR-024: a unit's test-out, at /unit/:unitId/test-out. */
  unitTestOut: {
    start: (api, { params }) =>
      api.POST('/api/v1/units/{id}/test-out', { params: id(params.unitId), body }),
    exit: () => '/learn',
  },
  /** FR-259: a section's test-out, at /section/:sectionId/test-out. */
  sectionTestOut: {
    start: (api, { params }) =>
      api.POST('/api/v1/sections/{id}/test-out', { params: id(params.sectionId), body }),
    exit: () => '/learn',
  },
  /** FR-057: a unit's challenge, at /unit/:unitId/challenge. */
  challenge: {
    start: (api, { params }) =>
      api.POST('/api/v1/units/{id}/challenge', { params: id(params.unitId), body }),
    exit: () => '/learn',
  },
  /** FR-094: a drill on one item, at /drill/:itemKey. */
  drill: {
    start: (api, { params }) =>
      api.POST('/api/v1/items/{key}/drill', { params: key(params.itemKey), body }),
    exit: back('/library'),
  },
  /** FR-245: a topic session, at /topic/:topicKey. */
  topic: {
    start: (api, { params }) =>
      api.POST('/api/v1/topics/{key}/session', { params: key(params.topicKey), body }),
    exit: back('/library/topics'),
  },
  /** FR-253: a story's questions, at /story/:storyKey. */
  story: {
    start: (api, { params }) =>
      api.POST('/api/v1/stories/{key}/session', { params: key(params.storyKey), body }),
    exit: ({ params }) => `/library/stories/${encodeURIComponent(params.storyKey ?? '')}`,
    exitReplaces: true,
  },
  /** FR-246: a practice mode, at /practice/:courseId/:modeId?options=... (FR-249: its picker). */
  practice: {
    start: (api, { params, search }) => {
      const options = search.get('options');
      return api.POST('/api/v1/courses/{id}/practice-modes/{mode}/session', {
        params: { path: { id: params.courseId ?? '', mode: params.modeId ?? '' } },
        body: options ? { options: options.split(',') } : {},
      });
    },
    exit: back('/library'),
  },
  /** FR-250: a study list, at /study-list/:listId. */
  studyList: {
    start: (api, { params }) =>
      api.POST('/api/v1/study-lists/{id}/practice', { params: id(params.listId), body }),
    exit: back('/library/lists'),
  },
  /** FR-248: a component's kanji, at /component/:courseId/:componentKey. */
  component: {
    start: (api, { params }) =>
      api.POST('/api/v1/courses/{id}/components/{component}/session', {
        params: { path: { id: params.courseId ?? '', component: params.componentKey ?? '' } },
        body,
      }),
    exit: back('/library/components'),
  },
  /** FR-254: a listening session, at /listening/:courseId?levels=... */
  listening: {
    start: (api, { params, search }) =>
      api.POST('/api/v1/courses/{id}/listening-session', {
        params: id(params.courseId),
        body: { levels: search.get('levels')?.split(',') ?? [] },
      }),
    exit: back('/library'),
  },
  /** FR-252: character practice, at /characters/:courseId/:script. */
  characters: {
    start: (api, { params }) =>
      api.POST('/api/v1/courses/{id}/character-practice/{script}/session', {
        params: { path: { id: params.courseId ?? '', script: params.script ?? '' } },
        body,
      }),
    exit: back('/library/kanji'),
  },
  /** FR-114: the due reviews, at /review/session; each answer is saved as it is given. */
  review: {
    start: (api, { activeCourseId }) =>
      api.POST('/api/v1/reviews/sessions', {
        params: { query: { courseId: activeCourseId ?? undefined } },
        body,
      }),
    exit: () => '/review',
  },
  /** FR-224: an author's preview, which records nothing. */
  preview: {
    start: (api, { params }) =>
      api.POST('/api/v1/authoring/lessons/{id}/preview', { params: id(params.lessonId), body }),
    exit: ({ params }) => `/authoring/lessons/${params.lessonId}`,
  },
} satisfies Record<string, PlayerMode>;

export type PlayerModeId = keyof typeof playerModes;
export const playerMode = (mode: PlayerModeId): PlayerMode => playerModes[mode];
