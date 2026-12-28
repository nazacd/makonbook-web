import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, type ComponentType } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';

import { noteAiRefusal } from '@/api/consent';
import { ApiError } from '@/api/client';
import { AuthProvider } from '@/auth/session';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { PageLoading } from '@/components/PageLoading';
import { AppShell } from '@/layouts/AppShell';
import { RequireArena, RequireAuth, RequireGuest, RequirePhone } from '@/layouts/RequireAuth';
import { AppearanceProvider } from '@/lib/appearance';
import { Attendance } from '@/screens/Attendance';
import { ChoosePassword } from '@/screens/ChoosePassword';
import { Home, StudentClasses } from '@/screens/Classes';
import { Password } from '@/screens/Password';
import { Profile } from '@/screens/Profile';
import { SignIn } from '@/screens/SignIn';
import { Username } from '@/screens/Username';

// Sign-in, Classes and Profile come with the first load; the rest arrives
// when first opened (the test runner with MathJax and the calculator, Words
// with its scheduler, the teacher's screens with the QR code), so a phone
// downloads only what it uses.
function page<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return lazy(() => load().then((m) => ({ default: m[name] })));
}
const Practice = page(() => import('@/screens/Practice'), 'Practice');
const PracticeTest = page(() => import('@/screens/PracticeTest'), 'PracticeTest');
const PracticeRun = page(() => import('@/screens/PracticeRun'), 'PracticeRun');
const PracticeResult = page(() => import('@/screens/PracticeResult'), 'PracticeResult');
const PracticeReview = page(() => import('@/screens/PracticeReview'), 'PracticeReview');
const PracticeHistory = page(() => import('@/screens/PracticeHistory'), 'PracticeHistory');
const Words = page(() => import('@/screens/Words'), 'Words');
const ProgressPage = page(() => import('@/screens/Progress'), 'Progress');
const RoomPage = page(() => import('@/screens/Room'), 'Room');
const RatingPage = page(() => import('@/screens/Rating'), 'Rating');
const Grades = page(() => import('@/screens/Grades'), 'Grades');
const TermExamsMoved = page(() => import('@/screens/Grades'), 'TermExamsMoved');
const TermExamResult = page(() => import('@/screens/TermExamResult'), 'TermExamResult');
const SupportPage = page(() => import('@/screens/Support'), 'Support');
const SupportBookingsPage = page(() => import('@/screens/Support'), 'TeacherBookings');
const WordsList = page(() => import('@/screens/WordsList'), 'WordsList');
const Study = page(() => import('@/screens/Study'), 'Study');
const Pairs = page(() => import('@/screens/vocab/Pairs'), 'Pairs');
const Unscramble = page(() => import('@/screens/vocab/Unscramble'), 'Unscramble');
const FillGap = page(() => import('@/screens/vocab/FillGap'), 'FillGap');
const Competitions = page(() => import('@/screens/competitions/Competitions'), 'Competitions');
const CompetitionPage = page(() => import('@/screens/competitions/CompetitionPage'), 'CompetitionPage');
const QuestionBank = page(() => import('@/screens/practice/QuestionBank'), 'QuestionBank');
const SubjectBank = page(() => import('@/screens/practice/BankPages'), 'SubjectBank');
const SavedQuestions = page(() => import('@/screens/practice/BankPages'), 'SavedQuestions');
const PracticeSetsHistory = page(() => import('@/screens/practice/BankPages'), 'PracticeHistory');
const Universities = page(() => import('@/screens/universities/Universities'), 'Universities');
const UniversityPage = page(() => import('@/screens/universities/UniversityPage'), 'UniversityPage');
const Leaderboard = page(() => import('@/screens/vocab/Leaderboard'), 'Leaderboard');
const Decks = page(() => import('@/screens/vocab/Decks'), 'Decks');
const DeckDetail = page(() => import('@/screens/vocab/DeckDetail'), 'DeckDetail');
const DeckEditor = page(() => import('@/screens/vocab/DeckEditor'), 'DeckEditor');
const AttendanceSession = page(() => import('@/screens/AttendanceSession'), 'AttendanceSession');
const NewResults = page(() => import('@/screens/TeacherPractice'), 'NewResults');
const GroupPractice = page(() => import('@/screens/TeacherPractice'), 'GroupPractice');
const GroupVocab = page(() => import('@/screens/TeacherWords'), 'GroupVocab');
const LevelCheck = page(() => import("@/screens/LevelCheck"), "LevelCheck");
const TrainingHall = page(() => import('@/screens/TrainingHall'), 'TrainingHall');
const Drill = page(() => import('@/screens/Drill'), 'Drill');
const ProblemQuestions = page(() => import('@/screens/ProblemQuestions'), 'ProblemQuestions');
const SignUp = page(() => import('@/screens/SignUp'), 'SignUp');
const ResetPassword = page(() => import('@/screens/ResetPassword'), 'ResetPassword');
const Roadmaps = page(() => import('@/screens/roadmap/Roadmaps'), 'Roadmaps');
const Onboarding = page(() => import('@/screens/roadmap/Onboarding'), 'Onboarding');
const DreamUniversity = page(() => import('@/screens/DreamUniversity'), 'DreamUniversity');
const Library = page(() => import('@/screens/Library'), 'Library');
const HomeworkSet = page(() => import('@/screens/teacher/HomeworkSet'), 'HomeworkSetPage');
const LibraryReader = page(() => import('@/screens/LibraryReader'), 'LibraryReader');
const RoadmapMap = page(() => import('@/screens/roadmap/RoadmapMap'), 'RoadmapMap');
const RoadmapUnit = page(() => import('@/screens/roadmap/RoadmapUnit'), 'RoadmapUnit');
const RoadmapLesson = page(() => import('@/screens/roadmap/RoadmapLesson'), 'RoadmapLesson');
const FoundationMap = page(() => import('@/screens/foundation/FoundationMap'), 'FoundationMap');
const FoundationStop = page(() => import('@/screens/foundation/FoundationStop'), 'FoundationStop');
const FoundationLesson = page(() => import('@/screens/foundation/FoundationLesson'), 'FoundationLesson');
const TeacherCurriculum = page(() => import('@/screens/foundation/TeacherCurriculum'), 'TeacherCurriculum');
const TeacherFoundationLesson = page(() => import('@/screens/foundation/TeacherLesson'), 'TeacherLesson');
const FoundationRun = page(() => import('@/screens/foundation/FoundationRun'), 'FoundationRun');
const FoundationStudentWork = page(() => import('@/screens/foundation/StudentWork'), 'StudentWork');
const FoundationMistakes = page(() => import('@/screens/foundation/Mistakes'), 'Mistakes');
const FoundationExtraStop = page(() => import('@/screens/foundation/ExtraStop'), 'ExtraStop');
const TeacherExtraStop = page(() => import('@/screens/foundation/ExtraStop'), 'TeacherExtraStop');
const AssessmentRun = page(() => import('@/screens/roadmap/AssessmentRun'), 'AssessmentRun');
const GoogleCallback = page(() => import('@/screens/GoogleCallback'), 'GoogleCallback');
const TelegramCallback = page(() => import('@/screens/TelegramCallback'), 'TelegramCallback');
const StudentAssignments = lazy(() => import('@/screens/StudentAssignments').then((m) => ({ default: m.StudentAssignments })));
const TeacherAssignments = page(() => import('@/screens/teacher/Assignments'), 'TeacherAssignments');
const NewAssignment = page(() => import('@/screens/teacher/NewAssignment'), 'NewAssignment');
const AssignmentDetail = page(() => import('@/screens/teacher/AssignmentDetail'), 'AssignmentDetail');
const TeacherGroups = page(() => import('@/screens/teacher/Groups'), 'TeacherGroups');
const GroupHub = page(() => import('@/screens/teacher/Groups'), 'GroupHub');
const ArenaShell = page(() => import('@/screens/arena/ArenaShell'), 'ArenaShell');
const ArenaLobby = page(() => import('@/screens/arena/Lobby'), 'Lobby');
const ArenaSearching = page(() => import('@/screens/arena/Searching'), 'Searching');
const ArenaBots = page(() => import('@/screens/arena/Bots'), 'Bots');
const ArenaDuel = page(() => import('@/screens/arena/Duel'), 'Duel');
const ArenaResult = page(() => import('@/screens/arena/Result'), 'Result');
const ArenaReview = page(() => import('@/screens/arena/Review'), 'Review');
const ArenaRanks = page(() => import('@/screens/arena/Ranks'), 'Ranks');
const ArenaPlayer = page(() => import('@/screens/arena/Player'), 'Player');
const ArenaRooms = page(() => import('@/screens/arena/Rooms'), 'Rooms');
const ArenaLive = page(() => import('@/screens/arena/Live'), 'Live');
const ArenaFriends = page(() => import('@/screens/arena/Friends'), 'Friends');
const ArenaChat = page(() => import('@/screens/arena/Chat'), 'Chat');
const ArenaCups = page(() => import('@/screens/arena/Cups'), 'Cups');
const ArenaCup = page(() => import('@/screens/arena/Cups'), 'CupPage');
const ArenaWatch = lazy(() => import('@/screens/arena/Duel').then((m) => ({ default: () => <m.Duel spectator /> })));

// Someone may say no to the AI on their phone while this page is open.
const onError = (error: unknown) => noteAiRefusal(queryClient, error);
const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Retry once when the network or the server failed; an answer the API
      // meant (401, 403 password_change_required, 429…) is final.
      retry: (count, error) => count < 1 && (!(error instanceof ApiError) || error.status === 0 || error.status >= 500),
    },
    mutations: { retry: false },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppearanceProvider>
        <AuthProvider>
          <BrowserRouter>
            <ErrorBoundary>
            <Suspense fallback={<PageLoading full />}>
            <Routes>
                <Route path="/level-check/:subject?" element={<LevelCheck />} />
                <Route path="/online-level-check" element={<LevelCheck />} />
              {/* Signed in or not: a forgotten password, or a first one after signing up with Google. */}
              <Route path="/reset-password" element={<ResetPassword />} />
              {/* Signing in with Telegram, or (signed in) proving the number with it. */}
              <Route path="/auth/telegram" element={<TelegramCallback />} />
              <Route element={<RequireGuest />}>
                <Route path="/sign-in" element={<SignIn />} />
                <Route path="/sign-up" element={<SignUp />} />
                <Route path="/auth/google" element={<GoogleCallback />} />
              </Route>
              <Route element={<RequireAuth />}>
                <Route path="/choose-password" element={<ChoosePassword />} />
                {/* A test fills the screen, outside the frame; leaving goes through its Home button. */}
                <Route element={<RequirePhone />}>
                  <Route path="/onboarding" element={<Onboarding />} />
                  <Route path="/dream" element={<DreamUniversity />} />
                  <Route path="/library/:id" element={<LibraryReader />} />
                  <Route path="/homework/sets/:id" element={<HomeworkSet />} />
                  <Route path="/assessments/:id" element={<AssessmentRun />} />
                  <Route path="/foundation/attempts/:id" element={<FoundationRun />} />
                  <Route path="/practice/run/:code" element={<PracticeRun />} />
                  <Route path="/words/study" element={<Study />} />
                  <Route path="/words/play/pairs" element={<Pairs />} />
                  <Route path="/words/play/unscramble" element={<Unscramble />} />
                  <Route path="/words/play/gap" element={<FillGap />} />
                  <Route path="/training-hall/drill" element={<Drill />} />
                  {/* The Arena (spec 32): its own frame and look. */}
                  <Route element={<RequireArena />}>
                    <Route path="/arena" element={<ArenaShell />}>
                      <Route index element={<ArenaLobby />} />
                      <Route path="search" element={<ArenaSearching />} />
                      <Route path="bots" element={<ArenaBots />} />
                      <Route path="duel/:id" element={<ArenaDuel />} />
                      <Route path="result/:id" element={<ArenaResult />} />
                      <Route path="review/:id" element={<ArenaReview />} />
                      <Route path="ranks" element={<ArenaRanks />} />
                      <Route path="players/:id" element={<ArenaPlayer />} />
                      <Route path="rooms" element={<ArenaRooms />} />
                      <Route path="live" element={<ArenaLive />} />
                      <Route path="watch/:id" element={<ArenaWatch />} />
                      <Route path="friends" element={<ArenaFriends />} />
                      <Route path="chat" element={<ArenaChat />} />
                      <Route path="chat/:channel" element={<ArenaChat />} />
                      <Route path="cups" element={<ArenaCups />} />
                      <Route path="cups/:id" element={<ArenaCup />} />
                      <Route path="*" element={<Navigate to="/arena" replace />} />
                    </Route>
                  </Route>
                </Route>
                <Route element={<AppShell />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/classes" element={<StudentClasses />} />
                  <Route path="/training-hall" element={<TrainingHall />} />
                  <Route path="/problem-questions" element={<ProblemQuestions />} />
                  <Route path="/attendance/group/:groupId" element={<Attendance />} />
                  <Route path="/attendance/:id" element={<AttendanceSession />} />
                  <Route path="/practice/new" element={<NewResults />} />
                  <Route path="/practice/group/:id" element={<GroupPractice />} />
                  <Route path="/words/group/:id" element={<GroupVocab />} />
                  <Route path="/practice" element={<Practice />} />
                  <Route path="/practice/test/:code" element={<PracticeTest />} />
                  <Route path="/practice/history/:code" element={<PracticeHistory />} />
                  <Route path="/practice/result/:id" element={<PracticeResult />} />
                  <Route path="/practice/review/:id/:slot" element={<PracticeReview />} />
                  <Route path="/words" element={<Words />} />
                  <Route path="/progress" element={<ProgressPage />} />
                  <Route path="/room" element={<RoomPage />} />
                  <Route path="/rating" element={<RatingPage />} />
                  <Route path="/grades" element={<Grades />} />
                  <Route path="/grades/:seat" element={<TermExamResult />} />
                  <Route path="/term-exams" element={<TermExamsMoved />} />
                  <Route path="/term-exams/:seat" element={<TermExamsMoved />} />
                  <Route path="/support" element={<SupportPage />} />
                  <Route path="/support-bookings" element={<SupportBookingsPage />} />
                  <Route path="/support-bookings/:id" element={<SupportBookingsPage />} />
                  <Route path="/library" element={<Library />} />
                  <Route path="/universities" element={<Universities />} />
                  <Route path="/competitions" element={<Competitions />} />
                  <Route path="/competitions/:id" element={<CompetitionPage />} />
                  <Route path="/questions" element={<QuestionBank />} />
                  <Route path="/questions/saved" element={<SavedQuestions />} />
                  <Route path="/questions/history" element={<PracticeSetsHistory />} />
                  <Route path="/questions/:subject" element={<SubjectBank />} />
                  <Route path="/universities/:id" element={<UniversityPage />} />
                  <Route path="/words/list/:slug" element={<WordsList />} />
                  <Route path="/words/leaderboard" element={<Leaderboard />} />
                  <Route path="/words/decks" element={<Decks />} />
                  <Route path="/words/decks/new" element={<DeckEditor />} />
                  <Route path="/words/decks/:id" element={<DeckDetail />} />
                  <Route path="/words/decks/:id/edit" element={<DeckEditor />} />
                  <Route path="/homework" element={<StudentAssignments kind="homework" />} />
                  <Route path="/level-checks" element={<StudentAssignments kind="level_check" />} />
                  <Route path="/exams" element={<StudentAssignments kind="exam" />} />
                  <Route path="/assignments" element={<TeacherAssignments />} />
                  <Route path="/assignments/new" element={<NewAssignment />} />
                  <Route path="/assignments/:id" element={<AssignmentDetail />} />
                  <Route path="/groups" element={<TeacherGroups />} />
                  <Route path="/groups/:id" element={<GroupHub />} />
                  <Route path="/roadmaps" element={<Roadmaps />} />
                  <Route path="/roadmaps/:id" element={<RoadmapMap />} />
                  <Route path="/roadmaps/:id/units/:unitId" element={<RoadmapUnit />} />
                  <Route path="/roadmaps/:id/lessons/:lessonId" element={<RoadmapLesson />} />
                  {/* The Foundation course (spec 41): the map, a stop and the reader; the teacher's list and lesson view. */}
                  <Route path="/foundation" element={<FoundationMap />} />
                  <Route path="/foundation/stops/:unitId" element={<FoundationStop />} />
                  <Route path="/foundation/lessons/:lessonId" element={<FoundationLesson />} />
                  <Route path="/foundation/lessons/:lessonId/mistakes" element={<FoundationMistakes />} />
                  <Route path="/foundation/extra-stops/:stopId" element={<FoundationExtraStop />} />
                  <Route path="/teach/foundation" element={<TeacherCurriculum />} />
                  <Route path="/teach/foundation/lessons/:lessonId" element={<TeacherFoundationLesson />} />
                  <Route path="/groups/:id/foundation/students/:clientId" element={<FoundationStudentWork />} />
                  <Route path="/groups/:id/foundation/extra-stops/:stopId" element={<TeacherExtraStop />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/profile/username" element={<Username />} />
                  <Route path="/profile/password" element={<Password />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Route>
            </Routes>
            </Suspense>
            </ErrorBoundary>
          </BrowserRouter>
        </AuthProvider>
      </AppearanceProvider>
    </QueryClientProvider>
  );
}
