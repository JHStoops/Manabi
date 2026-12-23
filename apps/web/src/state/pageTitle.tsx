import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  useLayoutEffect,
} from 'react';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MixedText, VisuallyHidden } from '../ui';
import { ActivePluginContext } from './plugins';

// WCAG 2.4.2: every screen names itself in the tab's title. A single-page app loads no new page
// when a link is followed, so a screen reader hears nothing by itself: the new screen's title is
// said through a live region, once per screen.

interface Title {
  text: string;
  /** The course language, for its words in the title. */
  lang?: string;
  /** The screen it names: while the next one opens, the last one's title is still here. */
  path?: string;
}
const SetTitleContext = createContext<(title: Title | null) => void>(() => undefined);

/** Whether the learner came to this screen from another one, rather than by loading the page. */
const ArrivedContext = createContext(false);
export const useArrived = () => useContext(ArrivedContext);

/** The screen's name, shown while it has loaded: `document.title` and what is said on arrival. */
export function PageTitle({ title, lang }: { title: string; lang?: string }) {
  const setTitle = useContext(SetTitleContext);
  const active = useContext(ActivePluginContext)?.code;
  const code = lang ?? active;
  useEffect(() => {
    setTitle({ text: title, lang: code });
    return () => setTitle(null);
  }, [setTitle, title, code]);
  return null;
}

export function PageTitleProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [title, setTitle] = useState<Title | null>(null);
  const here = useRef(pathname);
  // Set on commit, not in render: a link's screen renders ahead of time while it loads. It is before
  // the screens' own effects, which name them.
  useLayoutEffect(() => {
    here.current = pathname;
  }, [pathname]);
  // Until a screen has named itself, a new address is the page's own redirect, not a link.
  const settled = useRef(false);
  const nameScreen = useCallback((named: Title | null) => {
    settled.current = true;
    setTitle(named && { ...named, path: here.current });
  }, []);
  const first = useRef(pathname);
  const arrived = useRef(false);
  // The screen last said, so a title that changes within a screen is not said again.
  const said = useRef(pathname);
  if (!settled.current) first.current = said.current = pathname;
  else if (pathname !== first.current) arrived.current = true;
  const [announcement, setAnnouncement] = useState<Title>({ text: '' });

  useEffect(() => {
    document.title = title === null ? t('app.name') : `${title.text} · ${t('app.name')}`;
    if (title?.path !== pathname || said.current === pathname) return;
    said.current = pathname;
    setAnnouncement(title);
  }, [title, pathname, t]);

  return (
    <SetTitleContext.Provider value={nameScreen}>
      <ArrivedContext.Provider value={arrived.current}>{children}</ArrivedContext.Provider>
      <VisuallyHidden aria-live="polite" data-testid="route-announcer">
        <MixedText text={announcement.text} lang={announcement.lang} />
      </VisuallyHidden>
    </SetTitleContext.Provider>
  );
}
