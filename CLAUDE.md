# makonbook-web

The MakonBook web: the landing page at **makonbook.uz** (`landing/`) and the
student and teacher web app at **sat.makonbook.uz** (`app/`), one image, one
container on the VPS next to the API.

**Read `docs/handoff.md` first.** It has the decisions already made, the
scope and milestones, the logic that must be copied from the mobile app
unchanged, the API facts, how deployment works and the ground rules. It
predates the relaunch, the accounts rework and the roadmaps (both below):
the stack, the deployment and the copied logic still hold, but the app's
design is `docs/design.md` (the SATMAKON design system; the phone app keeps
its own), not the phone's. The API contract is `app/api/openapi.yaml` (a copy
of `nazacd/makonbook-api`'s; see `app/api/README.md`; `app/api/SOURCE` names
the commit it came from); the product is that repo's `docs/platform-spec.md`
(§9 practice, §21 accounts, §22 roadmaps, §23 assignments, §24 universities,
§25 the Library, §32 the Arena, §33 moderation, §34 Mako the tutor, §35
mid-term and final exams, §36 support lessons, §40 courses and grades).

Ground rules, short:
- Never commit secrets (the Desmos key, passwords, tokens). `.env` files only.
- Never put student data or test content in the repo; nor the curriculum,
  the university logos, or the design reference and its screenshots.
  `app/shots/` is git-ignored for Playwright screenshots.
- Before calling a step done: `npm run typecheck`, `npm run lint`,
  `npm run check:csp`, `npm run build` must pass (CI runs them, then builds the image and starts
  nginx in it), and try the flow in a real browser at laptop and phone widths.
- Branch on the API's `error.code`, never on its message. A 401 on a
  signed-in request means the session is gone: sign out locally.
- No " · " between words anywhere a person reads (nor an em dash or a
  bullet in its place): commas, plain words, or separate elements with a gap.
  `lib/groups.ts` still has one ("IV · names"), to change in the phone app first.
- Don't open pull requests unless asked; push to the branch named.

Layout: `landing/` (Vite, plain HTML/CSS/JS; see "The landing page"
below), `app/` (Vite, React, TypeScript strict, React Router, TanStack
Query, openapi-fetch + generated types, Tailwind 4 with the tokens in
`app/src/styles.css`, building blocks in `components/ui.tsx`), `docker/` (the container's nginx),
`deploy/` (the VPS: compose file, edge nginx blocks, `DEPLOY.md`).

In `app/src`: `api/` (client, generated `schema.d.ts`, queries, the error
wording), `auth/session.tsx` (who is signed in; the token in localStorage,
read once per tab: a sign-in or sign-out in another tab restarts this one,
and multi-request jobs check `sameSession()` before each request),
`layouts/` (`RequireAuth`/`RequireGuest`/`RequirePhone` decide who sees what, like the mobile
app's route guards; `AppShell` is the frame: sidebar on laptops, top bar and
bottom tabs on phones; the sidebar's rows are in the owner's default order,
day's work first (`STUDENT`, `TEACHER`), and each person drags them into
their own by the grip that shows on a hovered row, or moves them with the
arrow keys on it (`lib/navOrder`: `mb.sidebar.order.<person>` in this
browser, a new section placed after its default neighbour; the user menu
offers Reset when the order is one's own)), `screens/` (students' home is `Dashboard`; their
classes are at /classes), `api/learning.ts` (question stats, Ask later,
issue reports, goals), `lib/practice/mistakes.ts` (what attempts say per
question; the dashboard and the Training Hall use it),
`components/`, `lib/` (`schedule.ts`, `groups.ts`, `clock.ts` and
`practice/{types,grade,run}.ts` are copies from the mobile app: change them
there first; `practice/local.ts` and `hooks.ts` are this browser's storage
and queries: runs and attempts in localStorage, packages in IndexedDB; a run
written by another tab stops this tab's runner, and a hidden tab's clock is
paused). Question text is rendered by `components/practice/RichContent`
with MathJax from `/vendor` (`app/scripts/vendor.mjs`), formulas only, never
`$…$`. The Desmos calculator runs in its own page (`app/calculator.html`,
`src/calculator-frame.ts`), framed by the test screen, with its own policy
(`calculatorCsp` in `app/csp.ts`, `docker/calculator-headers.conf`); the app's
pages keep the strict one. The frame is same-origin, so it is no security
boundary (its scripts could read the token). It needs `VITE_DESMOS_API_KEY` in `app/.env` (and
as a GitHub secret for the image).
The mock tests list (`screens/Practice`): All, In progress and Passed; All is
every test in the catalog's order, with a button to the first one still to
do whenever it is out of view. Each test is a cover card
(`components/practice/cards/TestCard`): every mock test is the same full SAT,
so a card has no modules or counts, only its cover (`public/covers/test-1…8`,
SATMAKON's own, rotating by the test's code), the day, one date line, a
chip (New, Due, In progress, Done, Locked), a progress bar or the score, and
the action. A result (`screens/PracticeResult`) leads with the score
(`ScoreHero` in `components/practice/results/Summary`: the total of 1600
large, each section of 800 beside it, then right and wrong), and so does the
screen a finished test lands on (`Completion`); the questions come after.
The test screen (`screens/PracticeRun`) follows Bluebook's layout; its
highlights and notes (`components/practice/Annotations`) are character
offsets into a block's text, painted with the CSS Custom Highlight API and
kept in the run, never uploaded.
Vocabulary: `lib/vocab/{types,scheduler,progress}.ts` are copies from the
phone; `ts-fsrs` stays pinned to exactly 5.4.2 (no fuzz, 90 % retention) so
replaying the same review log gives the same cards on every device. The deck
and each person's log live in IndexedDB (`lib/idb.ts`); card states are only
ever derived from the log. The student's `/words` (`screens/Words`): today's
words, Ways to practise, their lists, today's count, streak and progress;
`Study` is the flashcard that turns over (the only thing that writes
reviews). The games (`screens/vocab/{Pairs,Unscramble,FillGap}`, full screen
at `/words/play/…`, framed by `components/vocab/Game`, logic in
`lib/vocab/games.ts`) draw from the lists turned on, shakiest words first,
and never touch the log; each finished round goes to the server
(`api/vocabSocial.ts`: `useRecordGame`, queued in localStorage until sent),
which keeps the bests (`useGameStats`) and the month's leaderboard
(`screens/vocab/Leaderboard`, spec 11.5: enrolled students see their groups
and everyone, free accounts everyone). Students' own decks (spec 11.6,
`screens/vocab/{Decks,DeckDetail,DeckEditor}`) are private until shared;
shared ones are in the community to add; teachers check reported ones
(Decks → To check). Own and added decks are studied like lists through
`useStudyDeck` (slug `deck:<id>`; read it, not `useDeck`, wherever words are
scheduled or played). Words are said aloud with the browser's own voices
(`lib/speak.ts`). Teachers: `lib/attendance/code.ts` is the phone's
copy of the QR signing and must match the API's
`internal/attendance/token.go`; the session screen polls every 3 s while
open and draws the code itself from the session secret. Type comes from the `t-*`
classes in `styles.css`, colours from the tokens, never `dark:` variants.

Accounts (spec §21; `api/accounts.ts`, `components/accounts/`): anyone can
make a student account. **Telegram** (`TelegramButton`; Telegram's own page
asks for the number) and **Google** (`startGoogle`) sign straight in, with no
form: the linked account, else the one with that phone or email, else a new
account with `status: 'registered'`. **Email** (`EmailCode`): a 6-digit code;
an account with the address signs in, a new address goes on to name, surname
and password (`SignUp`). `SignIn` takes a phone, email or username with a
password. Google comes back to `/auth/google#ticket=…` (`GoogleCallback`,
guests only); Telegram to `/auth/telegram?ticket=…&purpose=signin|verify`
(`TelegramCallback`, signed in or not: `verify` proves the signed-in person's
number). `/reset-password` is a code by SMS, then a new password. Show only
the ways `useAppConfig` says are on (`signup`, `email`, `google`, `telegram`,
`reset`). **No phone means locked:** `needsPhone(me)` (a registered student
without a phone) sees only the dashboard (`LockedHome`) and Profile;
`AppShell` greys the rest (`isLocked`), `PhoneLocked` stands in for a locked
page, `RequirePhone` keeps them off the full-screen routes, and the prove-phone
panel (`components/shell/ProvePhone`: `useProvePanel` offers it once per visit,
shortly after the first click or after 10 s, and again whenever something
locked is opened) proves the number by SMS code (`PhoneCode`,
`purpose="verify"`) or Telegram. Proving a number that already has an account
**merges** this one into it (the API answers a login for that account):
`adopt` the login and reload the page. Registered students with a phone see
Classes locked (`enrolledOnly` items, `LockedModal`) and only the mock tests
marked open to all (`enrolled_only` on the others: `LockedTestCard`). Profile
(`screens/Profile`, laid out after SatTashkent's): a header card (the photo
large and square, the name, Edit profile and the password, the season's own
scene at its right over a day or a night sky, `.pf-scene`, then username,
email and phone with their icons), the goals (the dream university's badge,
name and city, the target, the exam day), then the groups, the parent code
and the settings. Own names (`EditProfile`, `useSaveProfile`), a photo (`PhotoEditor` crops and
zooms to a 512×512 JPEG; `useSetPhoto`/`useRemovePhoto`; `photo_url` is a
path on the API's origin, as the Telegram photo copied at sign-up is), and a
first password for passwordless accounts (`has_password` false: the current
password is sent empty).

Roadmaps (spec §22; `api/roadmaps.ts`, with types derived from `paths[…]`;
`LessonDetail` is the client's return type because openapi-fetch drops
null-only fields): a student's courses as journeys, countries → units (a
university each) → lessons. `screens/roadmap/`: `Roadmaps` (a card per
course; a free account that hasn't done onboarding is offered it first),
`Onboarding` (full screen under `RequirePhone`, a night scene in every theme
(`.onb` in `styles.css`): a three.js globe (`components/globe/`, lazily
loaded; land dots from `public/globe/land.png`, Natural Earth) rises from the
bottom; the student chooses a **dream university** on it
(`components/onboarding/`: `UniversityPicker`, the tilting `UniversityCard`,
`Crest` for universities without a logo, `Mascot` slots, see
`docs/mascot-brief.md`), then the SAT questions float over it: scores are
dragged along an arc (`ScoreArc`: today in teal, the goal in gold, the climb
between, the dream's admitted range as a band), SAT dates are calendar leaves
with a countdown, the schedule is a week of seven columns; the target
starts from the university's admitted range; the finale draws an arc from
Tashkent. `POST /v1/me/onboarding` sets the goals (with `university_id`) and
builds the roadmaps; the SAT dates it offers are `lib/satDates.ts`, to update
each year. Universities: `api/universities.ts`, spec §24; the globe is
`components/globe/lazy.ts`. `/dream` (`screens/DreamUniversity`) is the same
choice on its own, for changing it later and for enrolled students; it saves
the goals as they are with the new `university_id`. The dashboard's Your SAT
card and the top of every roadmap map show the dream university), `RoadmapMap`
(`/roadmaps/:id`: a night map scrolled bottom to top, laid out by
`journey.ts` and drawn by `JourneyMap` (`Journey`: countries, walls with a
gate, the dotted path, the goal, lessons done at the top, Continue at the
bottom; `StopNode`, `TestNode`), which the Foundation course's map shares;
`Medallion` draws a stop from `stop.logo_url`, else the
university's initials; `flags.tsx` wraps flag-icons), `RoadmapUnit` (a stop's
lessons on a timeline), `RoadmapLesson` (objectives, notes, worked examples,
common mistakes, then the level check and the homework sets: a level check
passes at 70 %, and a lesson is done once it is passed and every set is
finished, which opens the next lesson), `AssessmentRun` (`/assessments/:id`,
full screen: answers go to the server as you go, grading happens there on
submit, then the result with explanations; submitting invalidates the
`['roadmaps']` queries. An open set, of every kind, is laid out like the
test screen, whose frame it shares (`components/practice/Chrome`: `Tool`,
`MoreMenu`, `CalcPane`, `useWide`): Go back and Directions, the clock in the
middle (`components/assessment/Clock`: time left, or time spent with Pause;
Hide), the tools (Reference and Calculator for Math, Highlight, More); the
question under a strip with its number, Mark for Review and the cross-out
tool; a passage beside its question on laptops; the footer with the title,
the question list (`components/assessment/Navigator`: a popover that scrolls
however long the set is, cells by state, Group answered, Finish), Back and
the next step. Marks for review, struck choices and highlights are kept in
this browser per set (`mb.assessment.marks.<person>.<id>`) and never
uploaded. Arrow keys turn the questions). Free accounts see the units past the first country
locked `enrolled_only`; a locked lesson answers 403 `lesson_locked` or
`enrolled_only`. Teachers have no roadmaps. The curriculum and the logos are
SATMAKON's own and never committed: the mock makes a course up, or loads
real files from `MOCK_CURRICULUM=<folder>` (with `logos/`) on your machine.

The Foundation course (spec §41, §42; `api/foundation.ts`, on the API's
generic course paths `/v1/me/courses/{course}`… with the course
`math-foundation-v2`): the new Foundation
Math course, 36 lessons in 12 units (a university stop each), written in
SATMAKON's private curriculum repository and served by the API while its
`FOUNDATION_V2` is on; otherwise every call answers 404 and the app shows
nothing of it (no card, no sidebar row, no error: `isAbsent`). It **replaces
the old `math-foundation` roadmap** (spec 41.5): while it is live the API
leaves that roadmap out of every list and answers 404 for its pages (the
phone too), and `GET /v1/me/foundation` says whether the course is the
student's (`yours`: a Foundation group, or Foundation Math chosen in
onboarding; `group_name`). Students: its card on Roadmaps and the
dashboard's Roadmap widget in the old card's look (`screens/roadmap/courses.ts`:
`useCourses`, `summarize`), the old roadmap's pages redirect to `/foundation`
(`OldFoundationGate`), onboarding lands there; the map at
`/foundation` (`FoundationMap`, in the roadmaps' `JourneyMap` layout: the
route's countries, the stops with their logos, number and checkpoint badge,
each month's test on the path after its last stop, a modal to start it, "Your
class is on lesson N" and the free limit as chips, Continue to the next open
lesson; teachers see it without progress, or with `?group=<id>` one group's
place, extra stops and lesson flow), a stop at
`/foundation/stops/:unitId` (`FoundationStop`, laid out like `RoadmapUnit`:
its lessons on a timeline, its checkpoint and month test as `route.tsx`'s
`TestRow`); a lesson is done, open or locked: `not_started` until the
group's teacher starts it or marks the place before it done (spec 42.3),
`previous_lesson` without a group until the lesson before is done, "Your
class is on …" from `group_state` (else `group_lesson`); the group's extra
stops (spec 42.5) are small teal nodes after their lesson's stop
(`ExtraNode`) and cards after their lesson, each with its page at
`/foundation/extra-stops/:stopId` (`ExtraStop`: the review, the fresh set and
the new level check as `stop_*` attempts, a kind note where a part is empty); a free account opens 3 lessons, the rest
`enrolled_only`; checkpoints and month tests start when the lesson they follow
is open, timed, practice only) and the reader at
`/foundation/lessons/:lessonId` (`FoundationLesson`: one part at a time under a
sticky bar, Start, the steps, Summary, Practice; the part is `?step=` and the
last one is kept as `mb.foundation.step.<person>.<lesson>` to offer going on;
`403 lesson_locked` says to finish the lesson before). Answers are typed in
the curriculum's line syntax (its `docs/marking.md`) into
`components/lesson/AnswerInput` (one field per `item.input.parts`, maths keys
and the words "No solution", "All real numbers", "Infinitely many" by `kind`,
`<` `>` `=` and yes/no as buttons, help by kind and `item.form`, a live preview
from `POST …/preview` a moment after typing stops, quiet on 429/503 and paused
for Retry-After after a 429 because previews share the marking limit with the
checks); **the browser never marks**. "Your turn" in a step is checked any
number of times (`checkTry`, `MarkNote`: right, not in the asked form, wrong,
can't be read). Practice (`LessonPractice`: warm-up, class work, level check,
more practice after a failed one, homework core and extra, with their status
and due date) runs full screen at `/foundation/attempts/:id`
(`FoundationRun`): own pace (two tries, form and unreadable use none, then the
book's answer; `self` items are compared and "I got it"/"Not yet"; a summary)
or a test (answers and seconds saved as you go, the countdown of
`deadline_at` that never blocks a late hand-in, a confirm when blanks are
left, then the result with each answer, "Back to step N" and More practice for
a level check). Every call on an attempt answers the whole attempt, which
replaces the cached one; `503 marker_unavailable` keeps what was typed.
Homework mistakes (spec 43.1; a core exercise wrong after two tries): the
lesson's Practice shows "Revise your mistakes" once `progress.homework` has
some, and `/foundation/lessons/:lessonId/mistakes` (`Mistakes`) opens one
mistake at a time with its steps, the next step the page's one filled button:
the solution (`useMistakeSolution`: the answer, then the lesson's exercises of
the same set with their lines, drawn as in the lesson; about a third of the
real exercises have none, and `OnlyTheAnswer` says so), Mako when `mako_required`
(`useMakoExplains`: a query run by a press, so one request is out at a time
and his answer survives leaving the page; up to a minute; no answer lets the
student go on; `429 tutor_limit` puts the similar problems first and says
when, `useMakoLimit`, which also reads the page's `mako_next_at`), then three similar problems run in `FoundationRun`
(`SimilarRun`, kind `homework_similar`, place `<lesson>/<exercise>`), each
starting the next. Counts and "done" are the server's (`mistakesLeft`); the
fields that came later (`done`, `mako_next_at`, the examples' lines) may be
missing from an API that is live, and nothing breaks; without
`progress.homework` (an older API) all of it is hidden (`homeworkOf`).
Homework checks (spec 43.3; `api/homework.ts`,
`components/homework/HomeworkChecks`) are only read here, the support teacher
marks in the phone app: a widget on Your progress, and a group's Homework
checks tab for its teachers (an absent student without a mark shows "Absent");
finishing attendance says how many parents get a message (`parents_to_tell`); the group's progress table has a Homework view.
Teachers: the sidebar's Curriculum (`/teach/foundation`, shown only while the
course loads, with a link to the students' map), the teacher's lesson (`TeacherLesson`: timing, board,
questions per step, everything open, the practice lists with answers; it
prints), the lesson flow on Today, the group's tab and the teacher's map
(`Flow`: the place learning or next, Start learning, Confirm done, Add extra
stop and Undo from `flow.next`, a confirm saying what happens for all but
Start, the 409s read the flow again; the old one tap answers 410
`position_retired`; "Where is your group?" while `flow.setup.done` is false
and Change lesson after it (`LessonChange`: a lesson picked, its effects from
`…/flow/lesson/preview` shown before anything changes, a reason for 3
lessons or more, which a manager reviews; lessons before it become done,
taught before the app, and students owe nothing there)), the group's Foundation tab (shown when `GET
/v1/teacher/groups/{id}/courses/math-foundation-v2` answers: the flow, its
extra stops (each with its teachers' page at
`/groups/:id/foundation/extra-stops/:stopId`), students × lessons with checkpoints and month tests, the
first column sticky and the table scrolling inside itself, due dates, the
flow's log; a
Foundation group's Students tab counts the course's lessons and its old
Roadmap tab is gone; New assignment no longer offers the old course and
points such a group to its Foundation tab) and a
student's work, read only, at `/groups/:id/foundation/students/:clientId`
(`StudentWork`; no button there changes a student's work). The blocks are
`components/lesson/Blocks` (text, list, rule, figure,
example line by line, try with the answer field and hint and solution from the reveal endpoint,
mistake; an unknown type draws nothing); `Parts` holds the head, goals, intro,
words and summary. Maths there is **KaTeX** (`lib/lesson/tex.ts`,
`components/lesson/Math`, loaded with the reader only; the SAT screens stay on
MathJax): `\hla`/`\hlb` become `\htmlClass{hl-a|hl-b}` (KaTeX `trust` for
`\htmlClass` alone) coloured by `--color-hl-a`/`--color-hl-b`; a formula on
its own wraps before each `=` (`splitChain`, the curriculum's `split_chain`).
Figures are SVG text shown as `<img>` data URLs on a white card, never as
markup. The mock (`mock/foundation.cjs`) makes a course up with made-up
practice (every answer kind), the lesson flow (group 501 seeded at lesson 2
from the old count) and extra stops built from the made-up answers, keeps
attempts, flows and due dates in
memory, marks with a small made-up reader (`mock/foundation-marker.cjs`; the
real marker is the curriculum's), or serves a real course package from
outside the repo with `MOCK_FOUNDATION_PACKAGE=<file>` (`MOCK_FOUNDATION=off`
plays the switch off, `MOCK_MARKER=off` the marker down, `MOCK_MAKO=slow|down|busy|limit|off` how
Mako answers, `MOCK_HOMEWORK=off` the API without the homework rule and the
checks of `mock/homework.cjs`, `=first` their first version; the last three also while it runs, by `POST
/v1/mock/switch`); never commit lesson
content.

Teachers' own homework (`api/homeworkSets.ts`; `/homework` for a teacher, `/homework/sets/:id`
full screen; hidden on a 404 and for a teacher without groups; a teacher who
said no to the AI can't import, nor anybody while the office hasn't switched
importing on; the rest works): a PDF is read by an AI
into a set of questions, the teacher checks them, and gives the set to groups
as ordinary homework, again and again. `lib/homework/upload.ts` sends the
file in small parts from any page and waits out a lost connection.
`screens/teacher/Homework`: the groups, those with no homework since their
last lesson first ("Given on paper" and "No homework this time" beside Give
homework; said without blame), the drop zone, the saved sets.
`screens/teacher/HomeworkSet`: the PDF's pages beside one question at a time,
those to check first, all by keyboard (the keys are listed behind `?`); the
editor (`QuestionEditor`) saves each field when it is left; a picture is cut
out by drawing a box on the page (`PdfPane`). A typed answer says how it
will be marked (`Counts`, from the API) and, for a list, whether its order
counts (`OrderSwitch`: one press saves `list_order`); a question nobody could read has its
place with no text, to copy in or leave out. `GiveHomework` proposes the next
lesson as the deadline and sends one `key` per opening, so nothing is given
twice. Students answer an `answer_kind` of expression, list, equation or text
in the courses' field (`components/practice/TypedAnswer`, loaded only then).
The mock is `mock/homework-sets.cjs` (made-up questions whatever the PDF; a
file named `notes`, `password`, `broken` or `month` fails, `missing` lacks a question, `order` asks
about a list, `busy` and `school` are held up (`progress.waiting`: said
calmly, nothing to press) until `MOCK_SETS=go`;
`MOCK_SETS=on|off|limit|month|month-end|no-order|old`).

Assignments (spec §23; `api/assignments.ts`): teachers give their groups
homework, level checks and exams with deadlines; the whole group gets the same
questions; the first finished work is the result (later tries are practice),
work after the deadline is marked late; one that opens later shows to its
students locked ("Opens …", not counted as due), and its teacher can Open
now. Students: `/homework`,
`/level-checks`, `/exams` (`screens/StudentAssignments`, cards in
`components/assignments/AssignmentCard`: the kind first, its colour and its
picture from `public/covers`, then the title, what it covers, the teacher's
note as a quote, one line of where it stands beside its size or result, and
the action), the sidebar's due counters, the
dashboard's Due work and Today's plan; homework and level checks run in
`AssessmentRun` (which also sends seconds per question as `times`), an exam
opens its mock test with `?sections=` chosen and is matched to the assignment
by the API. Accounts without a group see a pointer to their roadmap. On phones
the bottom bar's Assess tab opens the three lists; Mock tests is in More.
Teachers (sidebar Today, Assignments, Groups, Mock tests, Vocabulary):
`screens/teacher/Assignments` (the list), `NewAssignment` (group and kind,
then a curriculum lesson, skills and a mix, or a mock test; the drawn
questions with Swap through `QuestionPicker`; then title and dates in school
time), `AssignmentDetail` (students, per-question answers and time, skills; a
student's work; edit, close, delete while untouched) and `Groups` (each group's
hub: students, assignments, a students × lessons roadmap matrix, mock tests,
vocabulary, problem questions). New assignments notify the group's students
(`NotificationsDrawer`, unread badge on the bell).

Question bank (spec §22.8; `api/practiceSets.ts`): the hub at `/questions`
(`screens/practice/QuestionBank`: the two subjects with solved/total, then the
analytics from `GET /v1/me/practice/stats`: four figures, the weekly trend and,
per subject, accuracy by topic, time and accuracy by difficulty, in
`components/practice/BankCharts`; art in `BankArt`, SATMAKON's own), a
subject's topics at `/questions/:subject` (`BankPages`: difficulty, unsolved
only, order; choose topics, then at one's own pace or a Question Rush),
`/questions/saved` and `/questions/history`. The filters are `SelectMenu`
(`components/ui`: a menu drawn here, never a native `<select>` hidden under a
pill, which the browser paints in its own colours). Open to every student
with a phone, no paid tier. A set is an assessment of kind `practice` in
`AssessmentRun`: a rush is timed and handed in at zero; at one's own pace each
question is checked (`checkQuestion`) with its answer and explanation, once
(the choices turn green and red with a tick and a cross), and can be saved
(the star; the bookmark is Mark for Review, for this set only). "Report an
issue" is in every set's More menu and under each question of its review
(`components/practice/ReportIssue`, the test screen's dialog: given a
`SetQuestionRef` it sends `POST /v1/me/assessments/{id}/reports`, spec 9.6;
the admins see it with the reports from tests). One open set at a time: starting another
answers `practice_open` with it (`PracticeOpenError`). The trend's colours:
right green, wrong red, harder darker (`TREND`), with a legend, tooltips and a
table.

Universities (spec §24.5; `api/universitySection.ts`): every listed
university to browse (`screens/universities/Universities`: search, filters
and sorts kept in the address, cards, the student's own list, saved with
`useSaveUniversity`) and a page each (`UniversityPage`: the record's
admissions, costs, aid, and the country's visa and work facts; "Not
collected yet" where the data has nothing, never a guess; the collectors'
visa difficulty suggestion isn't shown until SATMAKON reviews it). The list's
`facts` are what filters read; most universities are only partly collected,
so a filter on a fact leaves out those without it. "Fit" compares the
student's target (goals) with the admitted middle 50 %. The mock reads a
checkout of the private data with `MOCK_UNIVERSITIES=<folder>`.

Library (spec §25; `api/library.ts`): SAT MAKON's own books, for everyone
signed in (students and teachers; sidebar Library). `screens/Library` is the
shelf (`components/library/BookCover`: `.book` in `styles.css`; subject
filter, search, Continue reading, each book's readers, Read and Download);
`screens/LibraryReader` (`/library/:id`, full screen under `RequirePhone`)
draws the PDF with pdf.js, loaded only there: two pages like an open book on
wide screens, one on phones; arrows, keys, swipe, a click at either side,
zoom, full screen. The page in view is saved to the server a moment after the
turning stops (`useSaveProgress`; the first save makes the person one of the
book's `views`). The whole PDF is fetched once with the bearer token
(`useBookFile`) and handed to pdf.js as a copy, so Download reuses it. pdf.js's
worker must be built as `.js` (`vite.config.ts`: the container's nginx has no
MIME type for `.mjs`, and the build fails on any `.mjs` output). The books
are never committed: the mock draws made-up ones, or reads a checkout of the
private `makonbook-library` with `MOCK_LIBRARY=<folder>`.

Competitions (spec §26; `api/competitions.ts`): timed contests made by
editors in the admin panel, open to every student with a phone, once each.
`screens/competitions/Competitions` (live, coming up, ended; an optional
prize line) and `CompetitionPage` (details, the rules, Take part / Continue /
Your result, and the board, polled every 15 s while live). An attempt is an
assessment of kind `competition` in `AssessmentRun`: its countdown is the
server's `deadline` measured against the server's clock (`server_time` minus
the query's `dataUpdatedAt`), it hands itself in at zero, a late save answers
409 `time_up` (dropped, not retried), and until the competition ends the
result shows the score and place only (`CompetitionResult`), refetching once
the end passes. Teachers see the list and boards but don't take part.

Mako and the seasons (web only, from the old MakonBook's V70 themes;
`docs/design.md` "Seasons and Mako"): **Mako the panda** is SATMAKON's
mascot, a vector rig in `components/mascot/Panda` (13 emotions by
`data-emotion`, the `.pd-*` CSS in `styles.css`; pupils follow the pointer,
he blinks, and the parent drives him through `PandaHandle`: `set`, `setBase`,
`talk`, `perk`). On the dashboard `MakoHello` is the header: "Welcome back",
the SAT summary, his bubble with the mood from `lib/mako.ts` (rule-based,
from the page's own data: work due, the streak, the weakest skill, words due,
the goals; never an AI, never invented numbers) and one next step at a time;
pokes, five in a row makes him cross, a double press celebrates. Onboarding's
`Mascot` slots are his poses. The **season** is `lib/season.ts`: from the
Tashkent calendar (`?season=…&holiday=…` previews one for the tab; `auto`
clears), with fixed holidays and the dated Hayits (update each year like
`satDates.ts`). `components/season/SeasonLayer` sits in `AppShell` at
z-index -1 (`.mbs-*`): the washes, the four scenes (`scenes.tsx`, SATMAKON's
own drawings, with a day and night sky) on the student's dashboard, the
particle canvas (`particles.ts`, pre-rendered sprites, wind from the
pointer, paused when hidden, fewer on other pages, none under reduced
motion or when Profile → "Seasonal effects" is off: `useSeasonFx`). A
holiday swaps the mix and Mako's greeting; `burst()` throws particles for
his celebrations. The logo is the season's own picture of the shield
(`SeasonShield` in `components/brand/Logo`, `public/brand/shield-<season>-<light|dark>.webp`:
made from the logo with Higgsfield: winter's frozen solid, the gaps turned
to frosted ice with snow heaped on top and icicles below; blossom, sun or
chinar leaves around the unchanged shield otherwise; deep purple by day and the brighter purple at
night, shown by `.theme-light-only`/`.theme-dark-only`). Winter also dresses
the frame (styles.css, "Winter's dressing", keyed on `html[data-season]`,
`data-season-fx` and `data-festive`, which `SeasonLayer` sets): `.mb-row` rows
wear a snow cap with icicles and snowflakes when open (`.mb-row-on`); the
row under the pointer is frozen instead, a thin rim of snow on top and
vector snowflakes at both edges (`--mbw-rim`, `--mbw-flakes-l/-r`; every
flake is six-armed, V-branched, barred, ringed or a star, drawn by a script,
never frost ferns); cards can wear the rim (`.mb-snowrim`) or a cluster of
flakes in a corner (`.mb-frostcorner`, `--mbw-flakes-corner`,
`.mb-frost-light` on a coloured card); `.mb-snowfall`
snows inside the sidebar, `.mb-avatar` has a frost
ring; in the festive weeks (`isFestive`: 1 December to 14 January) the open row
has holly and `SeasonShield` lays a Santa hat (`public/brand/hat.webp`,
Higgsfield) over the shield's corner. Nothing of this talks to
the API yet (a pinned season would come through `/v1/app/config`).

Gamification (spec §27; `api/gamification.ts`, `useGamification`): XP, the
level, the streak, three daily and three weekly quests and the achievements
are **computed by the API** from what it recorded (attempts, assessments,
reviews, games, reading, attendance); the web only shows them. The
dashboard's This week widget takes the streak from the server once loaded
(the 14-day strip's colours stay this browser's answers) and adds the level
and its XP bar; `/progress` (`screens/Progress`, sidebar Progress) is the
whole picture; Mako celebrates a level reached today or all daily quests
done (`lib/mako.ts`). The mock keeps a made-up ledger in
`mock/gamification.cjs` and awards for attempts, submits and reviews.
Achievements look like the old games' advancement toasts (`docs/achievements.md`;
`components/achievements/`): every icon is one of the owner's 16-pixel items
in `public/achievements/items` (`ItemIcon` in `Icons.tsx`), and nothing else,
drawn or borrowed; `catalogue.ts` is the one list of which item, group and
tree cell each achievement has (a new one gets a line there).
`AchievementToasts` (in `AppShell`) slides a slab in at the top right for each
unlock, quest done, the evening nudge and the cobwebs, once per device
(`mb.toasts.seen.<person>`), with a synthesised chime (`lib/sounds.ts`,
Profile → Sounds); the `.mc-*` styles and the pixel font (Mojang, in `public/fonts`,
self-hosted, toasts and slabs only). Calls that earn XP invalidate
`['gamification']` so the toast comes at once. The Progress page's
achievements are a tree (`components/achievements/Tree`, no window frame): a
pit of blocks (the owner's picture, dimmed by `--mc-pit` in the dark theme,
else drawn on a canvas), the 55 achievements joined by arrows, frames by tier
(`tier` from the API: advancement, goal, challenge; the six frame images in
`public/achievements`; frames are the tree's only), the ones up next
glowing, secrets as sacks, a slab tooltip; and a List toggle (`List`: by
group, All/Earned/To do, the bare item on a slab).

Mako's room (spec §28; `api/room.ts`; sidebar Mako's room, `/room`,
`screens/Room`): the old MakonRoom as the mascot's room. Six slots (wallpaper,
wall art, rug, furniture, light, plant), one item each; the API says which
items are unlocked (from gamification's figures: level, XP, best streak, word
reviews, quests) and keeps what is placed; the web only draws. The drawings
are the old room's own (`components/room/items.tsx`: each item drawn where it
stands in a 960 × 600 scene, so a thumbnail is the same drawing through a
smaller window, `THUMB`; `RoomDefs` holds their patterns and goes on the page
once), put together by `components/room/Scene` with a window onto the season
and three shelves where the earned achievements stand as their item icons.
Dark theme is night there (`--room-night`: a veil, a dark sky, the lamps
placed glow); the drawings' colours are otherwise the same in both themes.
On a laptop (1024 px wide and up) the room is the whole page beside the
sidebar, with no page scroll: the furnished part is a 960 × 600 stage, and
`RoomScene`'s `pad` carries the wall up and sideways and the floor down to
fill whatever shape the window is (`layoutOf` in `screens/Room` fits the
stage between the floating title and figures at the top and the picker, a
dock along the bottom); narrower windows keep the room on top and the picker
under it.
Mako sits on the rug, says which item is nearest to opening, tells about the
item under the pointer and reacts to what is placed. Pressing an unlocked item places it at once (`useEquip`,
optimistic); a locked one is shown in the room for a moment with what it
takes. Newly unlocked items (`is_new`) get one toast between them
(`AchievementToasts`, kind `room`), "New" tags in the room, and are then
marked seen (`useSeenRoom`). The room is read under the `['gamification']`
key, so anything that earns XP refetches it. A new item needs a line in the
API's catalogue, the mock's (`mock/room.cjs`) and a drawing in `items.tsx`
under the same code. Cosmetic only: nothing is bought, no score changes.

The teachers' rating (spec §29; `api/rating.ts`; sidebar Rating, `/rating`,
`screens/Rating` for students and `screens/teacher/Rating` for teachers): a
teacher rates each student after a lesson on five things (`CRITERIA`:
homework, progress, activity, attendance, behavior), 0 to 10 in halves, with
a comment the student reads; a month of ratings gives each student a figure
and, with enough of them, a place on the school's board. **The API computes
all of it and tells the rules** (`rules`: the newest rating's weight, how
many ratings make a group count, how many groups make a place, the board's
length, how long a lesson stays open): the web repeats none of them. The
student's page: the month's figure and place (or what is still missing, in
words), the five things as bars and a five-sided chart
(`components/rating/Radar`), the groups it comes from, the board
(`components/rating/Board`: a podium and a list, by a first name and an
initial) and each lesson with its scores and comment; a month menu. Enrolled
students only (`enrolledOnly` in the sidebar; the API answers `enrolled_only`
otherwise). The teacher's page: a group, the last week's days (lesson days
marked, rated ones ticked), then one sheet for the lesson: five `Score`
inputs a student (typed, or stepped by a half), All five to set a row at
once, Fill for the empty rows, a comment each, the app's attendance as a
chip that suggests the attendance score (`SUGGEST`), and Save for all the
complete rows together; a saved rating can be taken back while the lesson is
open. Nothing is sent until Save; leaving with unsaved scores asks first.
The Board tab is the same board for any of the last six months. The mock is
`mock/rating.cjs`.

Weekly ratings (the API's `/v1/teacher/rating/week` says `on` from the Monday
the office sets; off or a 404 keeps the page above exactly as it is): each
student once a week, whole scores of 0 to 5, until Sunday 23:59.
`screens/teacher/WeekRating`: the week with the teacher's groups and who is
left, then a group as a table (cards on a narrow screen, by the section's own
width). The API's suggestions are dashed, with their reason under them, and
**are saved only when the teacher confirms that student's row**; never add a
button that takes them all. "Everyone" sets one score for those not rated
yet, and each still has to be confirmed. The keyboard: 0 to 5, arrows, Enter.
A confirmed row goes to `lib/rating/queue` at once: one request at a time,
what finds no connection waits there with `saved_at` and is sent later from
any page, and an `older` or `refused` answer shows in the row. "Rate one
lesson" is a small link to the lesson's sheet. The student's page then shows
"Week by week" (`weeks`, out of 5). Only the main teacher pays for a missed
week (`pays` false: not theirs, so nothing about a fine). The mock:
`MOCK_WEEKLY=on|off|old|late|holiday`, also by `/v1/mock/switch`.

The rating's operations (spec §29.6 to §29.11; the office's side is the
admin panel in the API repo, `web/admin`: lesson calendars, missed ratings,
the rules, term grades, who uses the platform). What the web shows of it: a
lesson is rated only on a lesson day of the group (HolliHop's schedule with
the office's changes) and, by default, on that day until midnight school
time; the sheet says so itself (`lesson`, `editable`, `closes_on`), and a
save outside that answers 409 `rating_closed` or `not_lesson_day`. In the
groups the office switched on, the first lessons of each week **must** be
rated (`required`, each student `due`): the sheet shows a deadline banner
and Due marks, today's chip counts what is left, and what is still missing
at the deadline is a fine. The teacher's Missed tab (`useMissedRatings`,
`GET /v1/teacher/rating/missed`) lists their own fines by lesson, with what
is to pay; only the office waives one. Every figure in those sentences
(lessons a week, the fine, the days a lesson stays open) comes from `rules`.
The student's page also shows the official term grades (spec §30,
`term_grades`: monthly, mid-term and final, from the exams or entered in
the admin panel) when there
are any, and says so when the office keeps them off the board
(`mine.hidden`). Parents read the same through `GET /v1/parent/rating`,
which the phone app has yet to show.

Grades: the monthly, mid-term and final exams and the course grade they
make (spec §35 and §40; `api/termExams.ts`; sidebar Grades, `/grades`, which
was `/term-exams`: both old addresses redirect, `TermExamsMoved`; not the
assignments' `/exams`). The exams are sat **on paper**. The office
sets an exam, its groups (each in its subject) and its sittings on test
variants kept for exams, and the **examiners** type and check the papers,
answer the re-checks and publish, all in the admin panel (D59); the web has
the students' side only. Teachers have no page here (a teacher sent to
`/grades` lands on Today); a sitting names one only as the teacher in
the room. Students (`screens/Grades`, enrolled only), top to bottom: the
hero (`components/termExams/GradesHero`: the season's picture,
`public/grades/hero-<season>.webp`, made with Higgsfield, drifting, with the
season's particles on its own canvas while on screen; the GPA now, the mean
of the current courses' grade points, the average result and the next exam);
four tiles (`GradeStats`: average with a sparkline, best, latest with its
change on the result before it in the same course, questions right); the
exams to come (`NextExam`: the next one with its kind's picture and a
countdown); the **course grade** of each current course (spec §40,
`GET /v1/me/grades`, `CourseGrade`: a group's course runs to its next final,
and its grade is made from the teachers' ratings and the monthly, mid-term
and final results with the weights the examiners set, the API's `weights`,
never repeated here; a ring that sweeps round with the percent inside as a
bare number, the letter and its points beside; "How your grade is made", one bar where each part has its
share and fills it by its result; each result with its kind's picture);
"Every result" (every course's results on a timeline, a dot per result by
kind, missed ones hollow at 0, the average dashed, tooltips and a Table
view); the papers (each to `TermExamResult`, `/grades/:seat`: right of
total, percent, the SAT guide figure the API gives, each question right,
wrong or skipped, and one re-check within the days the API allows,
`appeal_until`); the courses that ended, folded; and how a course grade is
made, the weights as one bar. The page only adds up what the API sent
(`components/termExams/grades.ts`); the API works out every grade. The four
parts and the three kinds have one hue each (`--grade-*` in `styles.css`,
validated light and dark: teacher assessment teal, monthly violet, mid-term
pink, final amber) and the kinds a picture each
(`public/grades/kind-<kind>.webp`, Higgsfield). Sections play in (rings
sweep, bars grow, dots pop) when they scroll into view (`Reveal`, the
`.gr-*` styles), and nothing moves under reduced motion. The published
result is also the term grade on the Rating page (titled with its exam;
`title` null for one the office entered by hand). Notifications of kind
`exam` (times, results, re-checks answered) link here. The mock is
`mock/exams.cjs` (an English main sitting published, its retake waiting for
the examiners, Math in three days, a monthly exam twenty days ago, and
demo.student's courses: English and Math now, an English one that ended
with its final).

Support lessons (spec §36; `api/support.ts`, sidebar Support lessons,
`/support`; `screens/Support` splits by kind): extra help from a support
teacher of the student's branch. HolliHop has no mark for support teachers,
so the office chooses them among the synced teachers in the admin panel, or
makes the account of one HolliHop has no card for (spec 36.6: a teacher with
an id below zero, no groups, `me.arena` false; when HolliHop gets their card
the id changes under the same session, so never keep more than comforts
under it) (Support teachers, each for one branch; a branch admin only for
their own branches), with the topics (global) and the lessons. Students (enrolled
only): their requests (open ones with the time, room or link once planned,
Cancel my place or Take back the request until the notice the API gives;
before, with who cancelled and why, and Rate it in stars with a word),
then the branch's support teachers as cards (subjects, hours in words from
`hoursText`, room, languages, the planned sessions with seats) and Ask for
help: a topic and a note; the request joins a planned session of that
topic with a seat, else waits until the teacher plans one. Support teachers
(`screens/teacher/SupportPlanner`, only with `me.support`; the sidebar
counts the waiting requests): Lessons (requests waiting by topic, Plan a
time or Turn down; planned sessions with their students, Take out before
the start, who didn't come after it, Close the session, Change, Cancel),
Past (marks of who didn't come within a week) and Your card (weekly hours,
the card's words, the ratings without names). Plan a session offers the
days with hours in the next two weeks and the free starts every 30 minutes
(`startsIn` minus the past and their other sessions); the waiting requests
of the topic join it, oldest first. The API keeps every rule (the notice,
the open limit, the hours, clashes) and answers `support_*` codes; the web
only shows them. Times are school time (`fromSchool`, `schoolWhen` in
`components/support/parts`). Notifications of kind `support` link here.
The mock is `mock/support.cjs` (the API's topics, which its migration
brings from the old MakonBook; demo.teacher is an English support
teacher of Novza, demo.support one whose account the office made; `POST
/v1/mock/join` joins the latter with a HolliHop card; demo.student has a
lesson booked, a request waiting and one to rate).

Such a made account without groups (`supportOnly`): the pages that only work
on groups (Assignments, Groups, Rating, Mock tests) leave the menu, the
search and the phone's tabs, where Support lessons comes forward; their
addresses still open. Today shows the way to the support lessons and where
homework is marked (`SupportWork`). A HolliHop teacher whose groups have ended
keeps the whole menu: old assignments and missed ratings are there.

Teachers book support lessons for their own students (spec 36.7;
`api/bookings.ts`):
with the support teacher the office attached to them, at one of that
person's free times; it stands at once. An API without it answers 404 and
nothing of it shows; a teacher without a support teacher is told to ask the
office. `components/support/BookSheet` is the one sheet: from ticked rows of
a group's student table, from Support lessons (a group to choose), and to
change a booking or book a cancelled one again. The times are seven days in
columns (`TimeWeek`; green suits everybody ticked, a grey one says who has
what, an amber one who *may* have a lesson, `maybe`: said, never in the way);
ticking needs no new call (each slot names its busy students), another
length of topic does (own words always take an hour, `own_words`). A refusal (`Refused`) offers the API's nearest times.
The note is for the support teacher only: never on a student's page.
`screens/teacher/SupportBookings` (`/support-bookings`, and `/<id>` from a
notification) lists what needs another time first, then coming, then who
came in pages of 20; a `problem` that isn't `sure` stays where it is and
isn't counted; somebody who is a support teacher too gets tabs between it and the
planner. The planner has the lessons with a `problem` first and moves one in
one step. Students see who booked, "I can’t come", and their own teacher's
support teacher first (`yours`). Mock: `mock/support-bookings.cjs`,
`MOCK_BOOKING=old|none|full`, `MOCK_TAKEN=1` (somebody was faster).

Dashboard widgets can be hidden, lightly (`components/dashboard/Customise`:
the Customise menu in the header, a tick per widget, kept in this browser as
`mb.dashboard.hidden`; Today's plan and Your SAT always stay; the hidden ones
are named in one row at the bottom to bring back). No dragging, no editor.

What parents see of a teacher (`components/accounts/ParentCard`, spec 12.7): a
card in a HolliHop teacher's Profile from `me.parent_card` (none for others and
from an older API) with the school's photo and number (the office changes
them) and a Telegram username of their own. It takes two steps: saved
(`telegram_to_confirm`, parents don't see it), then its page opened and
"Yes, this is me", offered only after the link was pressed. The mock:
`MOCK_PARENT_CARD=on|old`; `taken_name` is another teacher's.

Permission for the AI (`api/consent.ts`, `components/consent`): a person may
say that their text must not go to the AI company behind Mako and the check
of chats and names. The phone app asks; **the web never asks by itself** and
does what they said: with `ai_permission.allowed` false Mako's places say he
is off with a way to switch him on (`MakoOff`, `useMakoOff`), homework goes
on without his step, chats are to read only, and names wait for a person
(`names_waiting`). A `403 ai_not_allowed` means they said it meanwhile: the
profile is read again (`noteAiRefusal`; the query client does it for every
query and mutation). The choice stands in the Profile (`AiSetting`), and the
question's words are the phone app's (`consent/words.ts`: change both). The
Arena's chat rules stand in the message box's place until accepted
(`CHAT_RULES_VERSION`), and "Report this answer" (`tutor/ReportAnswer`) under
everything Mako writes. A server without `ai_permission` shows none of it.
The mock: `MOCK_CONSENT=on|old`, `POST /v1/mock/names` accepts waiting names.

The Arena (spec §32; `api/arena.ts`; sidebar Arena, `/arena/*`,
`screens/arena/`; an account with `me.arena` false has no link to it and
`RequireArena` answers its addresses, `hasArena`): live 1-on-1 duels on approved multiple-choice bank
questions, SatTashkent's Duels built into the app. It has **its own frame and
look** (`ArenaShell`: a top bar with the way back to SATMAKON, its own theme
switch kept per device as `mb.arena.theme`, dark unless set to light, and
bottom tabs; the match pages drop both): the `--color-a-*` tokens in
`styles.css` (defined on `.arena`, so they don't follow the app's theme; read
them only inside it), the `.ar-*` classes, Newsreader for numbers and titles
and JetBrains Mono for clocks (`font-serif`, `font-mono`, loaded with the
Arena's pages only). **The server plays every match**; the web only draws
what it is sent and sends a choice. `lib/arena/stream.ts` reads
`GET /v1/arena/stream` (server-sent events, through fetch for the bearer
token; it reconnects by itself) and `ArenaShell` writes each `match` event
into that match's query and each `queue` event into the queue's, and goes to
a match the search found; clocks run on the server's time (`serverNow()`).
`Lobby` (the rating, Math/English, Ranked, topics, a bot if nobody comes,
single or best of three, the three time controls that start the search),
`Searching`, `Bots` (thirty, with a setup: format tiles, custom count and
time), `Duel` (`/arena/duel/:id`, full screen: the two seats with the
reader's on the left, the clock ring, Tied/Leading/Behind, the question with
`RichContent`, choices numbered 1–4, keys 1–4 and Enter, the reveal badge,
Resign, the calculator for math as on the test screen; while the stream is
down it asks every 2 s), `Result`, `Review`, `Ranks` and `Player` (ratings,
record, rating history, 26 weeks of activity, match history; on one's own
page the two settings; on another's, Add friend/Accept, Challenge, Message,
Watch, Report and Block). The social side (spec §32.6–32.8): `Friends`
(search, requests both ways, friends with Challenge/Message/Watch, the
blocked), `Rooms` (Play a friend: a room's code, open rooms, challenges to
you; a challenge is a room for one player, by their "who can challenge you"),
`Chat` (`ChatPane`: the global chat and one per friend, two panes on wide
screens; edit or delete your own, report or block others; the same pane is
the duel's chat drawer, where a spectator's message reaches the players only
after each reveal, which the server enforces), `Live` and the spectator view
(`/arena/watch/:id`, `Duel` with `spectator`; the shell opens the stream with
`?watch=`). The stream's `chat`, `friends`, `challenge` (a toast to accept or
decline, `ChallengeToasts`) and `room` (a room someone joined goes to the
match) events land in the shell. `MatchSetup` (`Setup.tsx`) is the one
dialog for a match's settings (bots, rooms, challenges). **A bot is marked
once wherever it shows**: the Bot tag beside its name (`NameLine`); its
avatar has initials like anyone's, and a match's kind is never written as
"bot" (`kindLabel` gives null for it). Facts on one line go side by side
with a gap (`Facts`), and settings in words come from `settingsText`.
**The Arena's pictures** (`ART` in `parts.tsx`, files in `public/arena`) were
made for it with Higgsfield in its night palette (near black, SATMAKON purple
light, a little gold) and stay dark in both themes, as framed cards with white
type: `ArtBanner` heads Cups, Live, Play a friend, Bots, the leaderboard and
Friends; the lobby's rating sits over the pencils; the lobby's other ways to
play are picture tiles; the result shows the wreath (a win) or the lone
pencil. `ArtMedia` plays the silent loops (`lobby`, `cups`, `win`, WebM then
MP4) and shows the still under reduced motion. Tiers have emblems
(`public/arena/tiers`, `TierEmblem`). SATMAKON purple is the Arena's accent:
`--color-a-brand-fill` for the main button, the chosen segment, a switch
that is on and the active tab. **Cups** (spec
§32.12, `screens/arena/Cups.tsx`, the Cups tab): tournaments any player makes
(a teacher's is official), listed or joined by a code, with an optional
password; `/arena/cups` lists them (being played, starting soon, finished
this week; all, official, yours; Make a cup, join by code), `/arena/cups/:id`
is a cup's page (join, leave, Start now and Call off for its maker, the code
to share; then the round and its clock, the reader's own match, the bracket,
the groups' tables, the players; the podium at the end; Report). **The server
runs the cup**: seeds, groups from twelve players, the knockout, a walkover
for whoever isn't there 30 s into a round. The page reads the cup every 4 s
while it is played; a player's match comes as the stream's `cup` event, and
the shell goes to it wherever they are in the Arena (`noteCupMatch`, so the
result leads back to the cup). The lobby shows the cup one is in
(`CupBanner`, from `me.cup`). The Arena's fifteen achievements are in the
Progress tree under the competitions (the `arena` group of `catalogue.ts`). The `.ar-*` classes
are in `@layer components`, so size utilities beside them win. Teachers play too and carry a **Teacher** badge
everywhere (`TeacherBadge`); a player shows as their username, else "Madina
K."; bots carry a Bot badge. Free accounts play once they have a phone
(`RequirePhone`). The mock is `mock/arena.cjs` (the same rules, a bot after
6 s, made-up players on the board; demo.student and demo.teacher can play
each other in two browsers) with `mock/arena-cups.cjs` (the cups' rules;
made-up players are always there and play each other in seconds; a cup being
played, two starting soon and one finished).

Automatic moderation (spec 33; the API checks with Claude, the web only
shows it): an Arena chat message is held until it passes. Its writer sees it
at once with `pending` ("Checking"), everyone else once it passes; one taken
down comes back to its writer alone with `removed` (the check's category,
worded by `REMOVED_FOR` in `screens/arena/Chat.tsx`), and others drop it.
Three removals in a day mute a player: `me.muted_until` puts a note in place
of the box (`403 muted`). Cup names, usernames, typed names and the email
sign-up can answer `422 name_not_allowed`, shown at the field; a shared deck
the check flags comes back hidden with its reason (`hidden_reason`). Nothing
of it is configured here: it is on when the API has a key. The office's side
is the admin panel's Arena page, in the API repo. The mock plays the check
with a few made-up rules (`mock/moderation.cjs`, 0.9 s).

Mako the tutor (spec 34; `api/tutor.ts`, `components/tutor/`): Mako is also
an AI tutor for enrolled students (`useMakoHere`: a student who isn't
`registered`, and `GET /v1/me/tutor` says available). `MakoPanel` (on the
test screen of a laptop a pane at the right whose width is dragged, the
calculator's `DockPane` from `components/practice/Chrome`, kept as
`mb.mako.width`; a sheet on phones; floating from a review) gives hints
(`openHints`), the free buttons (`chip`: explain, why:X, start and stuck for
Solve together) and typed questions, streamed (`sendTutor` reads the
server-sent events: thread, delta, done, error); a `command` from the page
starts Solve together. Remixes are `components/tutor/Remix` (`useRemix`,
`RemixPicker`, `RemixWash`, `RemixBody`, `RemixInline`): Remix first asks how
hard against the question (`RemixPicker`, OnePrep's "Difficulty of variant":
a three-stop slider, slightly easier, same, slightly harder, sent as
`difficulty`, remembered as `mb.remix.level`, then Generate); on the test
screen a remix takes the question's place (tagged Remixed, with ", easier" or
", harder", its own Check, Back to the question), and
while it is made the question area wears the purple wash (`.remix-wash`);
under a reviewed question it opens in place below it; never a modal. The
API decides how far he goes (`mode`: guide while work is open or a question
isn't checked, full after; `403 tutor_off` in a rush or a competition; a
remix is offered before the question is answered too) and keeps the
allowances (typed messages a day, `429 tutor_limit`; new remixes in any 15
days, the pool's being free, `429 remix_limit` with Retry-After, which
`remixErrorText` turns into a date); the web shows what it says. On the test
screen (`AssessmentRun`, not in a competition or a Question Rush) his three
buttons are in the footer's right beside Back and Next, with the question
list still centred (from 1024 px, `useMinWidth`; words from 1536 px, icons
below; a bar above the footer on narrower windows). The demo student has no
allowance of any kind on the API (nor in the mock). He is also offered
under each question of a set's result and of a mock test's review
(`MakoRow`, with the student's answer as `picked`). The page's main
elements and the panel are keyed apart (`question-…`, `remix-…`, `mako-…`):
a shared key once left the old question on screen beside the new one.
Teachers see counts only: `help` on an assignment's students, `hints`/`asks`
on its questions, and per question in a student's work. The mock is
`mock/tutor.cjs` (made-up hints and steps, a streamed reply, a small remix
pool).

The landing page (`landing/`, makonbook.uz, dev.makonbook.uz until it
moves): SATMAKON's page for everyone preparing for the SAT and a dream
university, not only the school's students; every button goes to
sat.makonbook.uz (free sign-up; enrolled students get more). Its own look,
not the app's: paper and ink, Source Serif 4 and Geist, `src/styles.css`
tokens with a dark theme, no gradients, glows or dot badges. Three pages,
`/`, `/uz/`, `/ru/`, written at build by `src/page/render.js` from the
dictionaries `src/page/i18n/{en,uz,ru}.js` (same keys; plurals as
`{one, few, many, other}`; `runtime` is what the scripts read from
`#words`) and `src/page/data.js` (prices, results, teachers, dates,
contacts: update with the school). Uzbek numbers and country names: Chrome
has no Uzbek data, so the page carries `numAlt` and Node-built region names.
The hero's index and the lookup (`src/lookup.js`) read the API's public
`GET /v1/universities` on the same origin (the edge sends it and the logos
to the API, `deploy/nginx-web.conf`; Vite's proxy in development, `MB_API`).
The finale is the 3D climb (`src/climb.js`, three.js from `/vendor`,
formulas drawn by MathJax at build into `src/formulas.json`). The results'
and teachers' photos (`public/school/`) are the ones published on
sat-makon.uz; the app screenshots (`public/shots/`) are taken from the mock.
`HERO` in `data.js` turns on a looping hero video (`public/hero/`) once there
is one. Its CSP is `csp.js`, the same in `docker/nginx.conf` (check:csp).

`app/mock/api.cjs` is a fictional API for working without the real one (its
header comment says how; competitions in `mock/competitions.cjs`, one of them two minutes long to watch the clock run out): the password is `demo-pass` unless
`MB_DEMO_PASSWORD` says otherwise, SMS and email codes are `123456`, Google
is `/v1/auth/google/start?as=name&email=…`, and Telegram's page is a small
form at `/v1/auth/telegram/mock`.
