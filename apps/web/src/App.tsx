import { Suspense, lazy, useLayoutEffect, useRef } from 'react';
import { css } from '@emotion/react';
import styled from '@emotion/styled';
import {
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigationType,
} from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CircleUserRound,
  LibraryBig,
  Repeat2,
  Route as RouteIcon,
  SlidersHorizontal,
  UsersRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import './i18n';
import { CelebrationHost } from './features/achievements/CelebrationHost';
import { TOOLS } from './features/authoring/tools';
import { CelebrationProvider, CelebrationScope } from './state/celebrations';
import { PathSectionProvider } from './state/pathSection';
import { CourseSelector } from './CourseSelector';
import { ActivePluginProvider } from './state/plugins';
import { PageTitleProvider, useArrived } from './state/pageTitle';
import { useSession, useSessionDispatch } from './state/session';
import { tapTarget, useMediaQuery, wash } from './theme';
import { Button } from './ui';

// SDD section 9: one lazy chunk per area. Admin and authoring chunks load only behind RequireAdmin.
const LearnPage = lazy(() => import('./features/learn/LearnPage'));
const PathPage = lazy(() => import('./features/learn/PathPage'));
const LessonPlayerPage = lazy(() => import('./features/learn/LessonPlayerPage'));
const ReviewPage = lazy(() => import('./features/review/ReviewPage'));
const LibraryPage = lazy(() => import('./features/library/LibraryPage'));
const CharacterLibraryPage = lazy(() => import('./features/library/CharacterLibraryPage'));
const KanjiDetailPage = lazy(() => import('./features/library/KanjiDetailPage'));
const KanaDetailPage = lazy(() => import('./features/library/KanaDetailPage'));
const GrammarReferencePage = lazy(() => import('./features/library/GrammarReferencePage'));
const GrammarPointPage = lazy(() => import('./features/library/GrammarPointPage'));
const WordPage = lazy(() => import('./features/library/WordPage'));
const AboutPage = lazy(() => import('./features/about/AboutPage'));
const VocabularyPage = lazy(() => import('./features/library/VocabularyPage'));
const DictionaryEntryPage = lazy(() => import('./features/library/DictionaryEntryPage'));
const DictionaryPage = lazy(() => import('./features/library/DictionaryPage'));
const TopicsPage = lazy(() => import('./features/library/TopicsPage'));
const TopicPage = lazy(() => import('./features/library/TopicPage'));
const StoriesPage = lazy(() => import('./features/library/StoriesPage'));
const StoryPage = lazy(() => import('./features/library/StoryPage'));
const StudyListsPage = lazy(() => import('./features/library/StudyListsPage'));
const StudyListPage = lazy(() => import('./features/library/StudyListPage'));
const ComponentsPage = lazy(() => import('./features/library/ComponentsPage'));
const ComponentPage = lazy(() => import('./features/library/ComponentPage'));
const SocialPage = lazy(() => import('./features/social/SocialPage'));
const ProfilePage = lazy(() => import('./features/profile/ProfilePage'));
const AdminPage = lazy(() => import('./features/admin/AdminPage'));
const AuthoringPage = lazy(() => import('./features/authoring/AuthoringPage'));
const AuthoringLevelPage = lazy(() => import('./features/authoring/LevelPage'));
const AuthoringToolPage = lazy(() => import('./features/authoring/ToolPage'));
const LessonEditorPage = lazy(() => import('./features/authoring/LessonEditorPage'));
// Password reset by emailed link (#23).
const ForgotPasswordPage = lazy(() => import('./features/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./features/auth/ResetPasswordPage'));

const SignInPage = lazy(() => import('./features/auth/SignInPage'));
const AcceptInvitePage = lazy(() => import('./features/auth/AcceptInvitePage'));
const ChangePasswordPage = lazy(() => import('./features/auth/ChangePasswordPage'));

const tabs = ['learn', 'review', 'library', 'social', 'profile'] as const;

// #243: outline icons drawn in currentColor, so every theme colors them.
const tabIcons: Record<(typeof tabs)[number] | 'admin', LucideIcon> = {
  learn: RouteIcon,
  review: Repeat2,
  library: LibraryBig,
  social: UsersRound,
  profile: CircleUserRound,
  admin: SlidersHorizontal,
};

function TabIcon({ name }: { name: keyof typeof tabIcons }) {
  const Icon = tabIcons[name];
  // aria-hidden: the visible label stays the link's only accessible name (IF-03).
  return <Icon size={24} aria-hidden="true" focusable="false" />;
}

// IF-01: bottom tab bar below 768 px, side rail above.
const Shell = styled.div<{ wide: boolean }>`
  display: flex;
  flex-direction: ${({ wide }) => (wide ? 'row' : 'column')};
  min-height: 100dvh;
`;

/** From here up the rail has room for labels beside the icons; below, they sit under them. */
const ROOMY = '@media (min-width: 1120px)';

const Nav = styled.nav<{ wide: boolean }>`
  display: flex;
  position: sticky;
  z-index: 5;
  background: ${({ theme }) => theme.colors.surface};
  ${({ wide, theme }) =>
    wide
      ? css`
          flex-direction: column;
          gap: ${theme.spacing(1)};
          top: 0;
          flex: 0 0 auto;
          width: 96px;
          height: 100dvh;
          /* A short or zoomed screen scrolls the rail (WCAG 1.4.10). */
          @media (max-height: 480px) {
            overflow-y: auto;
          }
          padding: ${theme.spacing(4)} ${theme.spacing(2)};
          border-right: 1px solid ${theme.colors.border};
          ${ROOMY} {
            width: 232px;
            padding: ${theme.spacing(5)} ${theme.spacing(3)};
          }
        `
      : css`
          bottom: 0;
          padding: ${theme.spacing(1)} ${theme.spacing(1)}
            max(${theme.spacing(1)}, env(safe-area-inset-bottom));
          border-top: 1px solid ${theme.colors.border};
          /* Zoomed in, it would cover much of the page (WCAG 1.4.10, 2.4.11). */
          @media (max-height: 360px) {
            position: static;
          }
          /* Equal shares, so six tabs still fit at 360 px; icon over label (#243). */
          > a {
            flex: 1 1 0;
          }
        `}
`;

const Tab = styled(NavLink, { shouldForwardProp: (prop) => prop !== 'wide' })<{ wide: boolean }>`
  ${({ theme }) => tapTarget(theme)};
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: ${({ theme }) => theme.spacing(1)} 2px;
  svg {
    flex: none;
    box-sizing: content-box;
    padding: 4px 14px;
    border-radius: ${({ theme }) => theme.radii.pill};
  }
  border-radius: ${({ theme }) => theme.radii.medium};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 0.75rem;
  font-weight: 500;
  text-decoration: none;

  &:hover {
    color: ${({ theme }) => theme.colors.text};
  }
  /* The current tab is marked by weight and a tint, not color alone (NFR-31). */
  &.active {
    color: ${({ theme }) => theme.colors.primary};
    font-weight: 600;
    svg {
      background: ${({ theme }) => wash(theme, theme.colors.primary, 14)};
    }
  }
  ${({ wide, theme }) =>
    wide &&
    css`
      min-height: 60px;
      ${ROOMY} {
        flex-direction: row;
        justify-content: flex-start;
        gap: ${theme.spacing(3)};
        min-height: 48px;
        padding: 0 ${theme.spacing(3)};
        font-size: ${theme.fontSizes.body};
        svg {
          padding: 0;
        }
        &.active {
          background: ${wash(theme, theme.colors.primary)};
          svg {
            background: none;
          }
        }
      }
    `}
`;

const Main = styled.main`
  flex: 1;
  min-width: 0;
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: ${({ theme }) => theme.spacing(5)} ${({ theme }) => theme.spacing(4)}
    ${({ theme }) => theme.spacing(10)};
  @media (min-width: 768px) {
    padding: ${({ theme }) => theme.spacing(10)} ${({ theme }) => theme.spacing(8)};
  }
  &:focus {
    outline: none;
  }
`;

// IF-03: keyboard users can jump past the rail; hidden until focused.
const SkipLink = styled.a`
  position: absolute;
  left: ${({ theme }) => theme.spacing(2)};
  top: ${({ theme }) => theme.spacing(2)};
  z-index: 6;
  padding: ${({ theme }) => theme.spacing(3)} ${({ theme }) => theme.spacing(4)};
  border-radius: ${({ theme }) => theme.radii.small};
  background: ${({ theme }) => theme.colors.primary};
  color: ${({ theme }) => theme.colors.primaryText};
  transform: translateY(-200%);
  &:focus {
    transform: none;
  }
`;

function Loading() {
  const { t } = useTranslation();
  return <p role="status">{t('app.loading')}</p>;
}

/**
 * WCAG 2.4.3: following a link in the app takes the focus and the scroll to the new screen, as
 * loading a page would. Back and Forward keep the scroll the browser restores. A screen that
 * focuses something of its own keeps it.
 */
function useFocusOnArrival() {
  const { pathname } = useLocation();
  const back = useNavigationType() === 'POP';
  const arrived = useArrived();
  const main = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!arrived || !main.current || main.current.contains(document.activeElement)) return;
    main.current.focus({ preventScroll: true });
    if (!back) document.documentElement.scrollTop = 0;
  }, [arrived, pathname]);
  return main;
}

function Layout() {
  const { t } = useTranslation();
  const { user } = useSession();
  const wide = useMediaQuery('(min-width: 768px)');
  const main = useFocusOnArrival();
  const nav = (
    <Nav wide={wide} aria-label={t('nav.label')} data-layout={wide ? 'rail' : 'tab-bar'}>
      {wide && <CourseSelector />}
      {tabs.map((tab) => (
        <Tab key={tab} wide={wide} to={`/${tab}`}>
          <TabIcon name={tab} />
          {t(`area.${tab}`)}
        </Tab>
      ))}
      {user?.role === 'admin' && (
        <Tab to="/admin" wide={wide}>
          <TabIcon name="admin" />
          {t('area.admin')}
        </Tab>
      )}
    </Nav>
  );
  // IF-03: DOM order matches visual order, so the rail comes before main and the tab bar after.
  return (
    <ActivePluginProvider>
      <Shell wide={wide}>
        <SkipLink href="#main">{t('nav.skip')}</SkipLink>
        {wide && nav}
        <Main ref={main} id="main" tabIndex={-1}>
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </Main>
        {!wide && nav}
      </Shell>
    </ActivePluginProvider>
  );
}

function RequireSignedIn() {
  const { status, user } = useSession();
  const dispatch = useSessionDispatch();
  const { t } = useTranslation();
  const { pathname } = useLocation();
  if (status === 'loading') return <Loading />;
  if (status === 'unreachable') {
    return (
      <Main>
        <p role="alert">{t('session.unreachable')}</p>
        <Button type="button" onClick={() => dispatch({ type: 'retry' })}>
          {t('session.retry')}
        </Button>
      </Main>
    );
  }
  if (status !== 'signedIn') return <Navigate to="/sign-in" replace />;
  // FR-005: a temporary password must be changed before anything else.
  if (user.mustChangePassword && pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }
  // FR-165: celebrations show over every signed-in screen, the full-screen player included.
  return (
    <CelebrationProvider>
      <CelebrationScope>
        <PathSectionProvider>
          <Outlet />
        </PathSectionProvider>
      </CelebrationScope>
      <CelebrationHost />
    </CelebrationProvider>
  );
}

function RequireAdmin() {
  return useSession().user?.role === 'admin' ? <Outlet /> : <Navigate to="/learn" replace />;
}

export function App() {
  return (
    <PageTitleProvider>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/sign-in" element={<SignInPage />} />
          <Route path="/invite" element={<AcceptInvitePage />} />
          {/* Password reset by emailed link (#23). */}
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route element={<RequireSignedIn />}>
            {/* Full screen, outside the tab layout (Product Spec section 2). */}
            <Route path="/lesson/:lessonId" element={<LessonPlayerPage mode="lesson" />} />
            <Route
              path="/unit/:unitId/test-out"
              element={<LessonPlayerPage mode="unitTestOut" />}
            />
            <Route
              path="/section/:sectionId/test-out"
              element={<LessonPlayerPage mode="sectionTestOut" />}
            />
            <Route path="/unit/:unitId/challenge" element={<LessonPlayerPage mode="challenge" />} />
            <Route path="/drill/:itemKey" element={<LessonPlayerPage mode="drill" />} />
            <Route path="/topic/:topicKey" element={<LessonPlayerPage mode="topic" />} />
            {/* FR-253: a story's comprehension questions. */}
            <Route path="/story/:storyKey" element={<LessonPlayerPage mode="story" />} />
            <Route
              path="/practice/:courseId/:modeId"
              element={<LessonPlayerPage mode="practice" />}
            />
            <Route path="/listening/:courseId" element={<LessonPlayerPage mode="listening" />} />
            <Route path="/study-list/:listId" element={<LessonPlayerPage mode="studyList" />} />
            <Route
              path="/component/:courseId/:componentKey"
              element={<LessonPlayerPage mode="component" />}
            />
            <Route
              path="/characters/:courseId/:script"
              element={<LessonPlayerPage mode="characters" />}
            />
            {/* FR-114: the review session runs in the same player, full screen. */}
            <Route path="/review/session" element={<LessonPlayerPage mode="review" />} />
            {/* FR-224: the lesson preview runs the real player, full screen. */}
            <Route element={<RequireAdmin />}>
              <Route
                path="/authoring/lessons/:lessonId/preview"
                element={<LessonPlayerPage mode="preview" />}
              />
            </Route>
            <Route path="/change-password" element={<ChangePasswordPage />} />
            <Route element={<Layout />}>
              <Route path="/learn" element={<LearnPage />} />
              {/* FR-020, FR-258: the whole course's path, a step away from Today. */}
              <Route path="/learn/path" element={<PathPage />} />
              <Route path="/review" element={<ReviewPage />} />
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/library/kanji" element={<CharacterLibraryPage />} />
              <Route path="/library/kanji/:key" element={<KanjiDetailPage />} />
              <Route path="/library/kana/:key" element={<KanaDetailPage />} />
              <Route path="/library/grammar" element={<GrammarReferencePage />} />
              <Route path="/library/grammar/:key" element={<GrammarPointPage />} />
              <Route path="/library/words" element={<VocabularyPage />} />
              <Route path="/library/dictionary" element={<DictionaryPage />} />
              <Route path="/library/dictionary/:sourceId" element={<DictionaryEntryPage />} />
              {/* FR-245: study by topic. */}
              <Route path="/library/topics" element={<TopicsPage />} />
              <Route path="/library/topics/:key" element={<TopicPage />} />
              {/* FR-253: short stories. */}
              <Route path="/library/stories" element={<StoriesPage />} />
              <Route path="/library/stories/:key" element={<StoryPage />} />
              {/* FR-250: the learner's study lists. */}
              <Route path="/library/lists" element={<StudyListsPage />} />
              <Route path="/library/lists/:id" element={<StudyListPage />} />
              {/* FR-248: study kanji by component. */}
              <Route path="/library/components" element={<ComponentsPage />} />
              <Route path="/library/components/:component" element={<ComponentPage />} />
              <Route path="/library/words/:key" element={<WordPage />} />
              <Route path="/social" element={<SocialPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route element={<RequireAdmin />}>
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/authoring" element={<AuthoringPage />} />
                {/* #520: one page per level of a course, and one per tool. */}
                {(['course', 'section', 'unit'] as const).map((level) => (
                  <Route
                    key={level}
                    path={`/authoring/${level}s/:id`}
                    element={<AuthoringLevelPage of={level} />}
                  />
                ))}
                {TOOLS.map((tool) => (
                  <Route
                    key={tool}
                    path={`/authoring/${tool}`}
                    element={<AuthoringToolPage key={tool} tool={tool} />}
                  />
                ))}
                <Route path="/authoring/lessons/:lessonId" element={<LessonEditorPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/learn" replace />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </PageTitleProvider>
  );
}
