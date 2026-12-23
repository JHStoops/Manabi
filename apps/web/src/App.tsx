import { Suspense, lazy } from 'react';
import styled from '@emotion/styled';
import { NavLink, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import './i18n';
import { CelebrationHost } from './features/achievements/CelebrationHost';
import { CelebrationProvider, CelebrationScope } from './state/celebrations';
import { PathSectionProvider } from './state/pathSection';
import { CourseSelector } from './CourseSelector';
import { ActivePluginProvider } from './state/plugins';
import { useSession, useSessionDispatch } from './state/session';
import { tapTarget, useMediaQuery } from './theme';

// SDD section 9: one lazy chunk per area. Admin and authoring chunks load only behind RequireAdmin.
const LearnPage = lazy(() => import('./features/learn/LearnPage'));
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
const LessonEditorPage = lazy(() => import('./features/authoring/LessonEditorPage'));
// Password reset by emailed link (#23).
const ForgotPasswordPage = lazy(() => import('./features/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./features/auth/ResetPasswordPage'));

const SignInPage = lazy(() => import('./features/auth/SignInPage'));
const AcceptInvitePage = lazy(() => import('./features/auth/AcceptInvitePage'));
const ChangePasswordPage = lazy(() => import('./features/auth/ChangePasswordPage'));

const tabs = ['learn', 'review', 'library', 'social', 'profile'] as const;

// #243: 24 px outline icons as SVG path data, drawn in currentColor so every theme colors them.
const tabIcons: Record<(typeof tabs)[number] | 'admin', string> = {
  learn: 'M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2zM22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z',
  review: 'M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5',
  library: 'M3 4h4v16H3zM9 4h4v16H9zM15 5.5l3.9-1 3.9 15.5-3.9 1z',
  social:
    'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a7 7 0 0 1 14 0v1M16 3.1a4 4 0 0 1 0 7.8M22 21v-1a6 6 0 0 0-4-5.7',
  profile: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM3 22a9 9 0 0 1 18 0',
  admin: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
};

function TabIcon({ name }: { name: keyof typeof tabIcons }) {
  // aria-hidden: the visible label stays the link's only accessible name (IF-03).
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={tabIcons[name]} />
    </svg>
  );
}

// IF-01: bottom tab bar below 768 px, side rail above.
const Shell = styled.div<{ wide: boolean }>`
  display: flex;
  flex-direction: ${({ wide }) => (wide ? 'row' : 'column')};
  min-height: 100dvh;
`;

const Nav = styled.nav<{ wide: boolean }>`
  display: flex;
  flex-direction: ${({ wide }) => (wide ? 'column' : 'row')};
  gap: ${({ theme }) => theme.spacing(1)};
  position: sticky;
  z-index: 1;
  background: ${({ theme }) => theme.colors.surface};
  ${({ wide, theme }) =>
    wide
      ? `top: 0;
         flex: 0 0 auto;
         width: 144px;
         height: 100dvh;
         padding: ${theme.spacing(4)} ${theme.spacing(2)};
         border-right: 1px solid ${theme.colors.border};`
      : `bottom: 0;
         padding: ${theme.spacing(1)} ${theme.spacing(1)} max(${theme.spacing(1)}, env(safe-area-inset-bottom));
         border-top: 1px solid ${theme.colors.border};
         /* Equal shares, so six tabs still fit at 360 px; icon over label (#243). */
         gap: 0;
         > a { flex: 1 1 0; flex-direction: column; justify-content: center; gap: 2px; padding: ${theme.spacing(1)} 2px; }`}
`;

const Tab = styled(NavLink)`
  ${({ theme }) => tapTarget(theme)};
  min-width: 0;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(2)};
  padding: ${({ theme }) => theme.spacing(2)};
  svg {
    flex: none;
  }
  border-radius: ${({ theme }) => theme.radii.small};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizes.small};
  font-weight: 600;
  text-decoration: none;

  &:hover {
    color: ${({ theme }) => theme.colors.text};
  }
  /* The current tab is marked by weight and a tint, not color alone (NFR-31). */
  &.active {
    background: ${({ theme }) => theme.colors.background};
    color: ${({ theme }) => theme.colors.primary};
    font-weight: 800;
  }
`;

const Main = styled.main`
  flex: 1;
  min-width: 0;
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
  padding: ${({ theme }) => theme.spacing(6)} ${({ theme }) => theme.spacing(4)}
    ${({ theme }) => theme.spacing(10)};
  @media (min-width: 768px) {
    padding: ${({ theme }) => theme.spacing(8)} ${({ theme }) => theme.spacing(8)};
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
  z-index: 2;
  padding: ${({ theme }) => theme.spacing(2)} ${({ theme }) => theme.spacing(4)};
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
  return <p>{t('app.loading')}</p>;
}

function Layout() {
  const { t } = useTranslation();
  const { user } = useSession();
  const wide = useMediaQuery('(min-width: 768px)');
  const nav = (
    <Nav wide={wide} aria-label={t('nav.label')} data-layout={wide ? 'rail' : 'tab-bar'}>
      {wide && <CourseSelector />}
      {tabs.map((tab) => (
        <Tab key={tab} to={`/${tab}`}>
          <TabIcon name={tab} />
          {t(`area.${tab}`)}
        </Tab>
      ))}
      {user?.role === 'admin' && (
        <Tab to="/admin">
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
        <Main id="main" tabIndex={-1}>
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
        <button type="button" onClick={() => dispatch({ type: 'retry' })}>
          {t('session.retry')}
        </button>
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
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/invite" element={<AcceptInvitePage />} />
        {/* Password reset by emailed link (#23). */}
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route element={<RequireSignedIn />}>
          {/* Full screen, outside the tab layout (Product Spec section 2). */}
          <Route path="/lesson/:lessonId" element={<LessonPlayerPage />} />
          <Route path="/unit/:unitId/test-out" element={<LessonPlayerPage />} />
          <Route path="/section/:sectionId/test-out" element={<LessonPlayerPage />} />
          <Route path="/unit/:unitId/challenge" element={<LessonPlayerPage challenge />} />
          <Route path="/drill/:itemKey" element={<LessonPlayerPage drill />} />
          <Route path="/topic/:topicKey" element={<LessonPlayerPage topic />} />
          {/* FR-253: a story's comprehension questions. */}
          <Route path="/story/:storyKey" element={<LessonPlayerPage story />} />
          <Route path="/practice/:courseId/:modeId" element={<LessonPlayerPage practice />} />
          <Route path="/listening/:courseId" element={<LessonPlayerPage listening />} />
          <Route path="/study-list/:listId" element={<LessonPlayerPage studyList />} />
          <Route
            path="/component/:courseId/:componentKey"
            element={<LessonPlayerPage component />}
          />
          <Route path="/characters/:courseId/:script" element={<LessonPlayerPage characters />} />
          {/* FR-114: the review session runs in the same player, full screen. */}
          <Route path="/review/session" element={<LessonPlayerPage review />} />
          {/* FR-224: the lesson preview runs the real player, full screen. */}
          <Route element={<RequireAdmin />}>
            <Route
              path="/authoring/lessons/:lessonId/preview"
              element={<LessonPlayerPage preview />}
            />
          </Route>
          <Route path="/change-password" element={<ChangePasswordPage />} />
          <Route element={<Layout />}>
            <Route path="/learn" element={<LearnPage />} />
            <Route path="/review" element={<ReviewPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/library/kanji" element={<CharacterLibraryPage />} />
            <Route path="/library/kanji/:key" element={<KanjiDetailPage />} />
            <Route path="/library/kana/:key" element={<KanaDetailPage />} />
            <Route path="/library/grammar" element={<GrammarReferencePage />} />
            <Route path="/library/grammar/:key" element={<GrammarPointPage />} />
            <Route path="/library/words" element={<VocabularyPage />} />
            <Route path="/library/dictionary" element={<DictionaryPage />} />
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
              <Route path="/authoring/lessons/:lessonId" element={<LessonEditorPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/learn" replace />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
