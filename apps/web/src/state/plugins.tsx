import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { UnknownLanguagePluginError } from '@manabi/core';
import type { CourseListEntry, LanguageFeatures, LanguagePlugin } from '@manabi/core';
import { useApi, useSettings } from './session';

/**
 * The language plugins the web app ships; a course names its plugin (FR-242). NFR-04: each is
 * downloaded when a course first needs it, so a learner does not wait for languages they do not
 * study.
 */
const shipped: Record<string, () => Promise<LanguagePlugin>> = {
  ja: () => import('@manabi/lang-ja').then((m) => m.japanese),
  es: () => import('@manabi/lang-es').then((m) => m.spanish),
  ru: () => import('@manabi/lang-ru').then((m) => m.russian),
};
const loaded = new Map<string, LanguagePlugin>();

/** The plugins loaded so far. Whoever reads one by its code awaits `loadPlugins` first. */
export const plugins = {
  has: (code: string) => loaded.has(code),
  get(code: string): LanguagePlugin {
    const plugin = loaded.get(code);
    if (!plugin) throw new UnknownLanguagePluginError(code);
    return plugin;
  },
};

/** Loads these plugins; one the app does not ship stays unknown. Rejects when a download fails. */
export async function loadPlugins(codes: Iterable<string>): Promise<void> {
  await Promise.all(
    [...new Set(codes)].map(async (code) => {
      if (loaded.has(code) || !Object.hasOwn(shipped, code)) return;
      loaded.set(code, await shipped[code]!());
    }),
  );
}

/** The active course's plugin; null while loading, with no active course, or an unknown plugin. */
export const ActivePluginContext = createContext<LanguagePlugin | null>(null);

/**
 * Whether the active plugin is still being looked up, known (`ready`), known to be absent
 * (`none`: no active course or an unknown plugin), or not known because the courses failed to
 * load (`error`). FR-241.
 */
export type ActivePluginStatus = 'loading' | 'ready' | 'none' | 'error';

/** Without a provider the plugin is reported as still loading. */
export const ActivePluginStatusContext = createContext<ActivePluginStatus>('loading');

/** FR-261: the learner's enrolled courses; empty while loading or with no active course. */
export const EnrolledCoursesContext = createContext<readonly CourseListEntry[]>([]);

/** FR-261 (#638): the published courses the learner is not enrolled in, for "Add a course". */
export const AvailableCoursesContext = createContext<readonly CourseListEntry[]>([]);

/** Looks up the active course's plugin from GET /courses whenever the active course changes. */
export function ActivePluginProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  // Enrolling dispatches the new active course to the session (LearnPage), so this follows it.
  const { activeCourseId } = useSettings();
  // The lookup's outcome for one course; derived below, so a changed course never shows the last one's.
  const [looked, setLooked] = useState<{
    courseId: number;
    plugin: LanguagePlugin | null;
    failed: boolean;
  } | null>(null);
  // Kept while a changed course is looked up, so the selector does not blink.
  const [enrolled, setEnrolled] = useState<readonly CourseListEntry[]>([]);

  const [available, setAvailable] = useState<readonly CourseListEntry[]>([]);

  useEffect(() => {
    let current = true;
    if (activeCourseId === null) return;
    api
      .GET('/api/v1/courses')
      .then(async ({ courses }) => {
        const code = courses.find((c) => c.id === activeCourseId)?.plugin;
        const own = courses.filter((c) => c.enrolled);
        const offered = courses.filter((c) => !c.enrolled && c.status === 'published');
        await loadPlugins(code ? [code] : []);
        if (!current) return;
        setEnrolled(own);
        setAvailable(offered);
        setLooked({
          courseId: activeCourseId,
          plugin: code && plugins.has(code) ? plugins.get(code) : null,
          failed: false,
        });
        // The other courses' plugins only give the selector their flags, so nothing waits for them;
        // it shows a course's title until then, and when one cannot be loaded.
        await loadPlugins([...own, ...offered].map((c) => c.plugin)).catch(() => undefined);
        if (current) {
          setEnrolled([...own]);
          setAvailable([...offered]);
        }
      })
      .catch(
        // Features stay off when courses cannot be loaded; the Learn tab shows the error.
        () => current && setLooked({ courseId: activeCourseId, plugin: null, failed: true }),
      );
    return () => {
      current = false;
    };
  }, [api, activeCourseId]);

  const known = activeCourseId !== null && looked?.courseId === activeCourseId;
  const plugin = known ? looked.plugin : null;
  const status: ActivePluginStatus =
    activeCourseId === null
      ? 'none'
      : !known
        ? 'loading'
        : looked.failed
          ? 'error'
          : plugin
            ? 'ready'
            : 'none';

  return (
    <ActivePluginStatusContext.Provider value={status}>
      <ActivePluginContext.Provider value={plugin}>
        <EnrolledCoursesContext.Provider value={enrolled}>
          <AvailableCoursesContext.Provider value={available}>
            {children}
          </AvailableCoursesContext.Provider>
        </EnrolledCoursesContext.Provider>
      </ActivePluginContext.Provider>
    </ActivePluginStatusContext.Provider>
  );
}

const noFeatures: LanguageFeatures = {
  characterStudy: false,
  strokeDrawing: false,
  readingAnnotations: false,
  inputConversion: false,
};

/** FR-241: the active course plugin's feature flags; all off without an active plugin. */
export function useFeatures(): LanguageFeatures {
  return useContext(ActivePluginContext)?.features ?? noFeatures;
}
