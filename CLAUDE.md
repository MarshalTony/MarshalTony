# Bishop Ogez High School SMIS — development state & working notes

Loaded automatically into every Claude Code session (and kept across context compaction).
**Keep it current:** after each feature, update "Feature inventory", "Live data state" and "Pending"
in the same commit. No secrets here (no passwords, keys or connection strings).

_Last updated: 2026-12-02 — staff ID cards._

## 1. What this is

School Management Information System for **Bishop Ogez High School, Bushenyi, Uganda** (O-Level S1–S4,
A-Level S5–S6). Built from the "master development prompt" (phases 1–7 all delivered), then extended
feature by feature with the school's owner (GitHub `MarshalTony`), who talks in short, informal
messages — confirm the intent, build, test, deploy, then report in plain language.

- Repo: `MarshalTony/MarshalTony` (local clone `/home/user/marshaltony`). Work on **`main`**; also push
  `main` → `claude/smis-foundation` (mirror). Default branch should be `main` (owner sets it in GitHub).
- Live: https://bishop-ogez-smis.vercel.app (Vercel project `bishop-ogez-smis`, id `prj_d5aBe0qDeHTHHc1QpEQVGH8BjAbQ`,
  team `team_EBuaZefLUMolycAayduPqUQO`, region fra1, **Hobby plan**).
- Database: Supabase project `bishop-ogez-smis` (ref `nvcnakuigxznmenqrpen`, eu-central-1), Postgres
  schema **`smis`**, app role `smis_app`. Use the Supabase MCP (`execute_sql`, project_id above) for
  read-only checks; never write production data except through the app.

## 2. Stack & architecture

Next.js 15.5 App Router + React 19 + TypeScript, Tailwind 3 (shadcn-style components in `src/components/ui`),
Prisma 6.19 + PostgreSQL, Zod, ExcelJS, @react-pdf/renderer (PDFs), Recharts, sharp (photo shrinking in PDFs).
See `docs/ARCHITECTURE.md`, `docs/SECURITY.md`, `docs/DEPLOYMENT.md`, `docs/API.md`.

- Pages: `src/app/(app)/**` (staff), portals under `/portal`. API routes: `src/app/api/**`
  (PDFs in `api/pdf/*`, reports in `api/reports/*`, exports, templates, files, `api/students/lookup`).
- Server actions: `src/server/actions/*.ts` via the `action()` wrapper in `src/server/action.ts`
  (auth + permission + Zod + error mapping + `revalidate` + `serverRedirect`).
- Domain logic: `src/server/**` (server-only), pure helpers in `src/lib/**` (unit-tested).
- Auth: DB-hashed session tokens; RBAC permission catalogue `src/lib/permissions.ts` (roles editable in DB).
- Fees ledger is **append-only** with 7 DB immutability triggers — never edit/delete financial rows; correct by reversal/adjustment.
- Files: storage drivers `database` (default on Vercel, `StoredFile.data`), `s3`, `local`. Images resized in the browser (`src/lib/resize-image.ts`; photos ≤800px JPEG, logo 512px PNG).
- Audit everything that changes data (`src/server/audit.ts`).

## 3. Conventions & gotchas (learned the hard way)

- **"use server" files may only export async actions, and must contain no inline callbacks in top-level
  arguments** (e.g. `z.enum(LIST.map((x) => …))` breaks the build: "Server Actions must be async functions").
  Put such arrays/callbacks in a non-server module (e.g. `src/server/leaving.ts`, `src/server/schemas.ts`). A test enforces exports.
- **Multi-value form fields must be named with `[]`** (`classIds[]`) — `formToObject` only makes arrays for `name[]`.
- Imports: `src/server/imports/kinds.ts` (ImportKind: columns or `columnsFor(ctx)`, templateRows, check, commit); always use `columnsOf(def, ctx)`
  for templates, reading uploads, previews and error reports. Shared activity access rule: `src/server/activities-access.ts`.
- Excel sheet names: no `* ? : \ / [ ]`, max 31 chars — sanitised in `reports/table.tsx` and `imports/excel.ts`.
- Large client payloads: send JSON in one hidden field (`payload`/`rows`) and parse with Zod in the action (bulk edit, allocation grid).
- After `prisma migrate dev` the running dev server keeps the old Prisma client → **restart `next dev`** (errors like "Unknown field … for include").
- react-pdf: fonts need `outputFileTracingIncludes` (in `next.config.ts`); hyphenation disabled in `pdf-kit.tsx`;
  use exact point widths with `flexShrink: 0` for table columns (percentages misalign); repeat headers with `fixed`.
- Vercel limits: response body ~4.5 MB (photos in multi-student PDFs are shrunk via `photoBuffers(ids, { maxPx })`), function 60 s.
- Never commit secrets; `.env` is local only. Commit messages end with the attribution lines supplied by the session.
- Pronouns in user-facing chat: they/them. Letters to schools use the student's recorded sex (he/she) — that is document content, fine.

## 4. Local development & verification

- Postgres stops between sessions: `service postgresql start`. Dev DB `smis_dev` (see `.env`), test DB `smis_test`
  (tests refuse any DB whose name lacks "test"; `tests/global-setup.ts` migrates + seeds it).
- Dev server: `npx next dev -p 3000`. Demo data: `npm run db:demo` (demo users and their password are in `prisma/demo-data.ts`;
  `teacher1` = Okello Peter, class teacher of S1 A, English everywhere; also `bursar`, `librarian`).
  Local admin password can be reset with a bcrypt update in a scratch script (never commit it).
- Checks before every commit: `npx tsc --noEmit`, `npx next lint`, `npx vitest run` (158 tests at last count:
  unit in `tests/unit`, DB integration in `tests/integration`). Acceptance suite: `npm run test:acceptance`.
- Browser verification with Playwright (pre-installed; `require('playwright')`), scripts kept in the scratchpad
  (they are not in the repo). Log in, drive the page, save PDFs and render them with `pdftoppm`/`pdftotext` to check.
  Restore any local data you change for a test. Do not claim success without running it.
- Safety: database deletes driven by shell variables get blocked — delete test data through the app's own Delete or with literal ids.

## 5. Deployment

Push to `main` → Vercel builds automatically (Hobby: builds queue; ~5–8 min). Build = `npm run vercel-build` =
`prisma generate && prisma migrate deploy && tsx prisma/seed.ts && next build` (seed is idempotent and only fills gaps).
Verify with `mcp__Vercel__list_deployments` (state READY) and, for migrations, `select migration_name from smis._prisma_migrations`.
Runtime logs are kept 1 hour. Env vars on Vercel: `DATABASE_URL` (transaction pooler :6543 with `pgbouncer=true&connection_limit=1&schema=smis`),
`DIRECT_URL` (session pooler :5432), `SEED_ADMIN_PASSWORD`, `STORAGE_DRIVER=database`, `APP_URL`; SMS/email/WhatsApp keys not yet set (messages log as NOT CONFIGURED).

Migrations (all additive after init): `init`, `financial_immutability`, `subject_result_status`, `stored_file_data`,
`continuous_assessment` (LearningActivity, ActivityScore, CompetencyRemark, SchoolPay code, altEmail, band descriptions),
`leaving_clearance` (StudentClearance, LeavingRecord), `comment_bank` (CommentTemplate), `subject_report_order` (Subject.reportOrder, default 100),
`subject_papers` (Subject.paperCount — sets A-Level subjects except GP/S-MTC to 2; Mark.paper + new unique key),
`clubs_houses_confirmation` (House, Club, ClubMember, StudentConfirmation; Student.houseId), `class_subjects` (ClassSubject + enum ClassSubjectStatus), `combination_category` (enum CombinationCategory; SubjectCombination.category, Stream.combinationCategory, with defaults), `head_signature` (SchoolSetting.headSignatureFileId), `theme_color` (SchoolSetting.themeColor), `support_contact` (SchoolSetting.supportName, supportPhone), `exam_sets` (ExamSet: term × class × exam type → considered), `idle_timeout` (SchoolSetting.idleTimeoutMinutes, default 5), `report_card_qr` (ReportCardIssue), `id_card_qr` (IdCardIssue), `student_signature` (Student.signatureFileId), `id_card_replacement` (IdCardIssue history: validUntil, cancelledAt/Reason/Note; studentId no longer unique), `student_soft_delete` (enum StudentStatus + DELETED; Student.deletedAt, deletedById, statusBeforeDelete), `staff_id_cards` (StaffIdCard).

## 6. Decisions agreed with the school (do not undo without asking)

- **Every S1–S4 report card (BOT, MOT, EOT…) = the school's two-page competency (CBC) card** (`src/server/reports/report-card-cbc.tsx`):
  page 1 Activities of Integration (chapters scored **out of 3**, average, identifier 3/2/1, descriptor, remark, teacher);
  page 2 "Summary of <exam type> Performance": **out of 20** (= avg ÷ 3 × 20) + **the exam out of 80** (column "BOT/80", "EOT/80"…; papers out of 100 are scaled) = total, grade **A 90–100, B 80–89, C 60–79, D 50–59, E 0–49**
  with the long descriptors, class-teacher & head-teacher comments, term dates, red "invalid without school stamp"; faint **crest watermark** on both pages (opacity 0.08, switch `reportTemplate.cbcWatermark`, default on); **student photo** top right of the letterhead opposite the crest (70×84, `ctx.photos` from `report-card.tsx`, follows `reportTemplate.showPhoto` like the A-Level card).
  Switchable in Settings → School profile (`reportTemplate.cbcOLevel`). A-Level (S5–S6) uses the school's A-Level paper format (below).
- **Missing scores stay as they are (owner 2026-12-01, "leave that the way it is"):** S1–S4 subject with no activity chapters → total = exam /80 only; chapters but no score → Out of 20 = 0; missing exam mark → total = activities only, graded as printed; S5–S6 missing paper = F9. Do not change to scaling/"Incomplete" without asking. (Readiness / Who is missing are the tools to catch gaps before printing.)
- **S5–S6 subjects: at most 3 principal subjects + 2 subsidiaries = General Paper + EITHER Sub-Maths OR Sub-ICT** (never both).
  Rule `src/lib/alevel.ts` (`aLevelProblems`), enforced in combinations (must be complete: 3P + GP + 1), profile subjects, bulk edit;
  violations listed on Students → Data check.
- **S5–S6 (A-Level) have no Activities of Integration**; their papers are out of 100. New exams ask for an O-Level max (80 for EOT) and an A-Level max (100).
- **A-Level papers:** every A-Level subject has **2 papers** (P/1, P/2; Sub-ICT S/1, S/2) except **General Paper and Sub-Maths (1 paper, S/1)** — `Subject.paperCount`, `Mark.paper` (unique exam×student×subject×paper). Marks entered per paper (tabs on the marks sheet, `?paper=`; Excel template per paper).
  Results combine papers (mean; missing/ABS paper = 0 once another has a mark; `combinePapers`) and A-Level subject grade/points come from paper grades (`src/lib/uace.ts`, engine `override`).
- **S5–S6 report card = the school's A-Level format** (`src/server/reports/report-card-alevel.tsx`, from the owner's schoolmonitorug sample): per paper a column for every exam of the term up to the printed one (B.O.T, E.O.T…),
  AVERAGE (missing exam = 0, rounded half up), PAPER GRADE D1–F9 (bands: scale appliesTo `PAPER`), GRADE A–F, COMMENT (paper band remark), INITIAL (subject teacher), TOTAL POINTS, grading scale, points key, comments, dates, crest watermark.
  Rules adopted (DOS to confirm): principal = worst paper (≤D2 A6, C3 B5, C4 C4, C5 D3, C6 E2, P7–P8 O1, F9 F0); subsidiary O1 if every paper ≤C6 else F0.
  The card grades the **term average**; exam results/rankings grade that exam alone. Switch `reportTemplate.aLevelPapers` (default on).
- **No DOS approval of marks** (Settings switch `reportTemplate.requireMarksApproval`, default off): saved marks count at once.
- **Examinations are always open for marks entry** — no open/close; only Publish/Unpublish (visibility to parents/students). New exams start `OPEN`.
- Printing report cards refreshes results automatically when marks changed (`ensureFreshResults`).
- **Teachers only see/enter their allocated subjects & streams**; the admin/DOS picks the **teacher first** (Teacher → Class → Subject → Term → Year) so the right subject teacher prints on the card.
- **Averages for analysis and comments = average across ALL subjects** as printed on the card (`src/server/exams/report-scores.ts`: CBC subject totals for every O-Level exam, subject % for A-Level).
- Report Cards page: Year → Term → Report (exam) → Class → Stream → Generate; or One student (search). Classes not in the exam are shown as such (fix by **Edit** on the exam).
- Exams can be **edited** (name, type, term, dates, classes) and **deleted** (exams with marks need the name typed).
- **Term closing / next term dates** (owner 2026-12-01): top card on Settings → Years & terms (`components/term-dates-form.tsx`, action `saveTermDates`, audited SET_TERM_DATES): pick any term (current first), *This term closes on* (`Term.endDate`) and *Next term begins on* (`Term.nextTermStart`, with a one-click suggestion = start of the following term), preview of the line printed on report cards. Validates close > opening and next > close. S1–S4 card SchoolPay code prints blank when empty or "0".
- **Current year/term switcher** (Settings → Years & terms; header badge from `app/(app)/layout.tsx` → `AppShell period`): `PeriodSwitcher` (year → term) calls `setCurrentTerm`; per-year readiness (terms, enrolled, subjects, allocations, fees, exams + warnings); `createAcademicYearWithTerms` (3 terms, dates from `src/lib/academic-year.ts`, optional allocation copy, fills previous last term's nextTermStart), `copyTeacherAllocations`, `deleteAcademicYear` (only if unused). New-year order: create → promote (old year current) → allocations/fees → switch.
- **Subjects by class (O-Level)** (Classes & Subjects → Subjects by class, `academics/classes`): `ClassSubject` (class × subject → COMPULSORY | OPTIONAL | NOT_OFFERED; no row = subject category). `defaultSubjectIds` (registration, quick reg, import, promotion, Data-check fix) gives the class's compulsory subjects; Bulk edit columns = optional in the class; profile picker hides not-offered; `setStudentSubjects` refuses adding not-offered. `applyClassSubjectRules` adds missing compulsory + removes not-offered without marks (optional untouched). Helpers `src/lib/class-subjects.ts`, `src/server/class-subjects.ts`.
- **A-Level stream follows the combination's category:** `SubjectCombination.category` (ARTS | SCIENCES; migration defaulted: Physics/Chemistry/Biology/Agriculture principal = Sciences, else Arts — so MEG = Arts) and `Stream.combinationCategory` (Settings → Classes & streams; else inferred from the name ARTS / SCIEN…; live S5 = ARTS, SCIENCE; S6 = A, B need setting). Placement `pickStream` (`src/lib/combination-stream.ts`), `streamForCombination` / `moveToStream` (`src/server/combination-stream.ts`, keeps enrolment, audits TRANSFER_STREAM) in register, quick reg, import, Bulk edit (client moves the stream select too), profile Change subjects, promotion S5→S6; Classes & Subjects shows misplaced count + *Move them to the right stream* (`placeStudentsByCombination`).
- **Exam sets ("considered exams", owner 2026-11-29, like schoolmonitorug):** Examinations → *Exam sets* (`exams/sets`, `exams.manage`; grid `components/exam-sets-grid.tsx`, action `saveExamSets`, audited SET_EXAM_SETS): per term × class switch on B.O.T / M.T / E.O.T / Mock. Rule `pickSets` (`src/lib/exam-sets.ts`, tested): printed exam's set on → the switched-on sets up to it; printed set off → that exam alone; nothing on → old behaviour (S1–S4 exam alone, S5–S6 every set up to it). `averageSets`: missing/ABS = 0, EX and not-set left out. S1–S4 card page 2 then shows B.O.T/80 … + **AVG/80** (+ /20 = total, grade) with a line "Exam score = average of …"; `oLevelSetScores` (`src/server/exams/exam-sets.ts`) reads the marks directly; `reportScores` uses the same, so score sheet, comments, analysis and results history match the card. S5–S6 card shows/averages only the switched-on sets. Labels B.O.T, M.T, E.O.T, MOCK.
- **Exam subjects follow the students:** `syncExamSubjects` (`src/server/exams/exam-subjects.ts`) adds every subject active students of an exam class take (usual max per level; never removes) —
  run on the exam page, marks sheet, readiness and results generation. (Bug 2026-11-20: exam created before S2/S3/S5 were imported had no subjects for them.)

## 7. Feature inventory (where things live)

- **Student status & Deleted list** (owner 2026-12-02): Students page has **status buttons with counts** (Active · Suspended · Left school [WITHDRAWN] · Transferred · Completed [GRADUATED] · Expelled · Deleted [office only]; labels in `src/lib/student-status.ts`; counts follow the other filters). Non-active lists show *Left on / reason* + **Re-activate** (`changeStudentStatus` → ACTIVE). **Delete is now a soft delete** (`softDeleteStudent` in `src/server/deletion.ts`: status DELETED, `statusBeforeDelete`, `deletedAt/ById`, portal login off; nothing erased) → **Restore** (`restoreStudent`, back to the previous status, audited RESTORE) or **Delete permanently** (`deleteStudentPermanently` → `deleteStudentRecord`, only from the Deleted list and only without history, audited DELETE_PERMANENTLY). `studentWhere` status ALL = not DELETED; admissions statistics skip DELETED; `changeStudentStatus` refuses DELETED students ("Restore first"); profile shows a Deleted banner with Restore; ID-card scan of a deleted student → "no longer a student (record withdrawn by the school)". Tests: `tests/integration/deletion.test.ts`.
- **Students:** list with smart search/filters (`src/server/queries/students.ts`, `components/student-filters.tsx`: main row Class/Stream/Sex/Day-boarding, *More filters* panel with count badge that auto-opens; choices are a draft until **Search** (or Enter) — changed ones outlined amber with a hint; removable chips under *Showing:* apply at once), profile (with **Results history**: chart, card averages/grades/change/positions, subject-by-subject — `components/results-history.tsx`), register/edit/delete,
  **Bulk edit** (`students/bulk`), **Photos** (`students/photos`, upload many by admission number), **Print list** PDFs (nominal roll,
  attendance, mark sheet, parents' contacts, photo register — `api/pdf/class-list`), **Leaving & clearance** (`students/[id]/leaving`,
  class board `students/clearance`, PDFs `api/pdf/leaving/[id]`: clearance form, leaving certificate/testimonial, transfer, recommendation),
  promotion, transfer stream, **ID cards** (owner 2026-12-01; `src/server/reports/id-cards.tsx` + `api/pdf/id-cards`: CR80 85.6×54 mm, 8 per A4 with corner cut marks; front = crest band in the theme colour, photo, name, adm. no., **Class = level range "S1 – S4" / "S5 – S6"** (one card for the whole level — owner 2026-12-02), sex, status, DOB, LIN, **Issued** (card's `firstIssuedAt`) + **Valid until** (31 Dec of the year the student should finish S4/S6 from the year of issue, `cardValidUntil` in `src/lib/id-card.ts`, tested; stored on the card at creation), *Holder's signature* (the student's own signature when captured) + *Issuing officer: Headteacher* with the saved headteacher's signature (`loadHeadSignature`),  back = holder line, terms of use (first: *Valid only while the holder is a current student of the school — scan the QR code to confirm*, owner 2026-12-02) + **QR code** (`IdCardIssue` history: the current card = row with `cancelledAt` null, token stable across reprints; `issueIdTokens`/`recordIdIssues` in `server/reports/verify.ts`) → `/verify/<token>` shows *Valid student ID* (current student: photo, name, adm. no., current class) or red *Not valid — reported lost/damaged* (cancelled), *Card expired* (past validUntil), *Not valid — no longer a student* (status ≠ ACTIVE); **Lost / damaged** button in the profile's *ID card* panel (`reportIdCardProblem`, students.manage, audited ID_CARD_LOST/DAMAGED) cancels the current card — the next print is a replacement with a new token and today's date of issue; the panel shows issued / valid until / times printed / cancelled cards, emergency contact (primary guardian), *If found, return to* school address/phone/email, faint crest; `layout=card` (default, owner 2026-12-01): every PDF page is exactly 85.6 × 54 mm (242.6 × 153 pt), borderless — front, then back, then the next student — for printing at actual size / card printers; `layout=sheet`: 8 per A4 where `sides=both` prints each fronts page then its backs page mirrored left↔right for long-edge duplex (`slot`); `sides=front|back` for either; one student (`studentId`, profile button) or any Students-list filter via **Print list → Student ID cards**; needs `students.manage` (back shows a parent's phone), max 600, audited PRINT_ID_CARDS), admission form, imports, **Statistics** (`students/statistics` + `api/reports/enrolment`:
  by class/stream, age × class × sex (EMIS, age on 1 Jan), day/boarding, admissions, leavers; logic `src/server/enrolment.ts`), **Data check** (`students/data-check`: no subjects / no enrolment
  with one-click fixes, A-Level without combination, likely duplicates, no parent, non-Ugandan phones, missing LIN/photo/DOB/SchoolPay; helpers `src/lib/data-check.ts`),
  **Clubs & Houses** (`students/groups`, detail `students/groups/[kind]/[id]`, actions `server/actions/groups.ts`, balanced share-out `src/lib/houses.ts`, member list `api/reports/group`; house on forms/Bulk edit/profile/export; filters `house`, `club` incl. `none`),
  **Quick registration** (`students/quick`, grid `components/quick-register-grid.tsx` with Excel paste, rules `src/lib/quick-register.ts`, action `server/actions/quick-register.ts`; all-or-nothing, duplicate-name guard),
  **Print full profile** (button on the profile → `api/pdf/student-profile/[id]`, `server/reports/student-profile.tsx`; fees/discipline/medical sections follow `fees.view`/`discipline.manage`/`welfare.confidential`; audited PRINT_PROFILE),
  **Student signatures** (owner 2026-12-01, option 2: captured once, printed on ID cards): Students → Manage → *Signatures* (`students/signatures`, `students.manage`): class/stream, list with ✓, current student with photo + `SignatureField` (pad or photo of paper, paper removed), *Save & next* → next unsigned (redirect limited to this page); actions `setStudentSignature` / `removeStudentSignature` (audited); private `StoredFile` category `STUDENT_SIGNATURE` (only `students.manage`, no-store); profile button *Add signature* / *Signature ✓*.
  **Confirm students** (`students/confirm`, per term `StudentConfirmation`, actions `server/actions/confirmation.ts`; filter `reported=yes|no` = current term; profile line). Shared tick list `components/member-picker.tsx`.
- **Academics:** subjects & combinations, **Report order** (`academics/order`, `Subject.reportOrder`; used by both report cards and the broadsheet), **Allocation grid** (`academics/grid`), allocations list, timetables, **Enter Scores**
  (`/scores`: Activity scores out of 3 for S1–S4 — typed or **Excel** (pre-filled template, one column per chapter; import kind `activities` with dynamic `columnsFor`); Exam scores for any exam of the term), **Comment Bank** (`/comment-bank`),
  Examinations (create/edit/delete, results, broadsheets, **Analysis** `exams/[id]/analysis` + PDF `api/reports/analysis`:
  winner, best/weakest subject, best stream, best 10/last 10 class, best 10/last 3 per stream, subject×stream with teachers,
  teacher averages, improvement vs comparison exam, at-risk), **Readiness** `exams/[id]/readiness` (marks / activity scores / comments
  progress per class × stream × subject, teachers to follow up; logic `src/server/exams/progress.ts` + `src/lib/exams/progress.ts`; header *Students missing scores* + per-row *who?* → `exams/[id]/missing` (filters class/stream/subject; learners missing exam mark per paper or activity chapters; PDF/Excel `api/reports/missing-scores`; logic `src/server/exams/missing.ts`, `src/lib/missing-scores.ts`)), comments page `exams/[id]/comments` (fill from bank, ↻),
  **Score sheet** (exam → Results, and Report Cards page next to Generate (needs `results.view`) → *Score sheet PDF / Excel / A–Z*; `api/reports/scoresheet`, `src/server/reports/scoresheet.tsx`, helpers `src/lib/scoresheet.ts`): class or stream, subject scores as on the report card (S1–S4 CBC total /100 = act/20 + exam/80; A-Level % + grade A–F, points), No., total, average, grade/points, class & stream positions (O-Level by all-subject average with ties; A-Level from results), foot: candidates, mean, highest, lowest, grade counts, teacher initials; A3 when >13 subjects. Old broadsheet kept as *Exam marks only (Excel)*.
  **Report Cards** (`/report-cards`; S1–S4 CBC card, S5–S6 A-Level paper card `report-card-alevel.tsx`), UNEB, attendance, assignments.
- **Staff ID cards** (owner 2026-12-02): same design/printing as student cards via shared `CardsDocument` in `src/server/reports/id-cards.tsx` (card-size pages or 8 per A4, `CardFaces`); faces in `src/server/reports/staff-id-cards.tsx` — front: "STAFF IDENTITY CARD", photo, name, staff no., position (designation), department, sex, holder's signature line, *Issuing officer: Headteacher* + saved signature, issued + valid until (**2 years** from issue, `staffCardValidUntil`); back: holder line, terms (first: *valid only while the holder works at the school*), QR, holder's phone, return-to. `StaffIdCard` table (token, history, cancel) with `issueStaffIdTokens`/`recordStaffIdIssues`; route `api/pdf/staff-id-cards` (`staff.manage`; `staffId` or the Staff list filters q/departmentId/status; layout/sides; audited PRINT_STAFF_ID_CARDS); Staff list *ID cards* menu (card size / A4), staff profile *Staff ID card* panel (print, **Lost / damaged** → `reportStaffIdCardProblem`, audited STAFF_ID_CARD_LOST/DAMAGED). `/verify/<token>` also checks staff cards: *Valid staff ID* (ACTIVE or ON_LEAVE), *Not valid — no longer working at the school* (EXITED/SUSPENDED), lost/damaged, expired.
- **Staff logins** (`staff/logins`, `users.manage`): per-staff create login with admin-chosen username + password and
  "must change at first sign-in" (default on), bulk create for everyone without one (first.last usernames, one starting password),
  set password / disable. Admin-typed passwords also in Settings → Users (create + Set password). Helpers `src/server/users.ts`.
- **Students page actions grouped** into `MenuButton` dropdowns (`components/menu-button.tsx`; opens towards the side with room): Print list · Reports (Statistics, Data check, Export) · Manage (Bulk edit, Photos, Clubs & Houses, Confirm, Clearance, Promote) · Add students (Register, Quick registration, Import); items follow permissions. `Tabs` wrap onto a second line instead of hidden scrolling.
- **Dashboard by role** (`app/(app)/dashboard/page.tsx`, data `src/server/dashboard.ts`, checklist rules `src/lib/dashboard.ts`, bar `components/progress-meter.tsx`): `settings.manage` → *Getting the school ready* checklist (hidden when all done); `exams.manage`/`marks.approve` → *Examinations this term* (loadProgress totals: marks, activities, CT/HT comments → Readiness / Who is missing) + latest-results charts; teachers → *My mark sheets* (subject × stream × exam progress, papers counted; activity chapters; links to the marks sheet) and *My class* (reported this term, comments for the latest exam) + timetable; school stats/finance kept below.
- **Performance colours on % charts:** `SimpleBarChart bands={{ passMark }}` colours bars green 70 %+ / amber pass–69 % / red below (`src/lib/performance-band.ts`, status palette), dashed pass-mark line, legend, band in tooltip — dashboard class & subject averages, exam results subject chart, analysis stream chart (follows the chosen pass mark).
- **Theme colour** (Settings → School profile → *Theme colour*; `components/theme-color-field.tsx`: crest colours found by `logoSwatches`, suggestions `PRESETS`, any colour, live preview; action `saveThemeColor`, empty = default blue, audited SET_THEME_COLOR): `SchoolSetting.themeColor` → `brandScale()` (`src/lib/theme.ts`, OKLCH with fixed lightness steps so contrast holds for any hue — tested) → `<ThemeStyle />` writes `--brand-50…950` (RGB triples) in the app, auth and portal layouts; `tailwind.config.ts` `brand-*` = `rgb(var(--brand-N) / <alpha-value>)`, defaults (blue) in `globals.css`. PDFs keep their own colours.
- **Sign-in page** (`app/(auth)/layout.tsx`): school colour panel with crest on a white tile, name, motto, P.O. Box + address and email (mailto) from the school profile (on phones under the form); form on the right (stacked on phones); under the form *Need help signing in? Contact <supportName>: <supportPhone>* (tap-to-call; Settings → School profile → Support contact; owner asked for the system admin's number instead of the school/headteacher lines — hidden when empty). `SchoolLogo tile` = crest on a white tile (menu bar, portal header).
- **Marks entry never loses work** (`components/use-draft.ts` + `src/lib/drafts.ts`, tested): `MarksGrid` and `ActivityGrid` keep changed cells in localStorage (`smis-draft:marks|activities:<sheet>`, each with the server value it replaced, so a draft never overwrites a mark saved by someone else since; `norm` treats 50 = 50.0, a = ABS), restore them with a notice (*Throw them away*), warn before leaving with unsaved changes, changed cells amber; `components/save-bar.tsx` sticky bottom bar *Saving… / N not saved yet / All saved* + Save. `ActionForm` catches network failures ("Could not reach the server … nothing lost") instead of crashing. Phones: bigger boxes (16px, no zoom), adm. no. under the name, **ABS** button per row (number keypad has no letters), sticky learner column on activity scores, `enterKeyHint`. Grids are keyed per sheet.
- **Install as app (PWA):** `src/app/manifest.ts` (dynamic: school name, theme colour, crest icons `/api/icon?size=192|512&solid=1` = crest on opaque white with margin), `public/sw.js` (no data caching; navigations offline → friendly "No internet" page; served `no-cache`), registered by `components/register-sw.tsx` in the root layout; `generateViewport` sets the phone status-bar colour from the theme; `appleWebApp` meta. Chrome installability check: no errors.
- **Automatic sign-out after inactivity** (owner 2026-11-29; Settings → Users → *Automatic sign-out*, `users.manage`, action `saveIdleTimeout`, choices 5/10/15/30/60/off, default **5 min**, audited SET_IDLE_TIMEOUT): `components/idle-guard.tsx` in the app and portal layouts — last activity (pointer/keys/touch/scroll/input) shared across tabs via localStorage `smis-last-activity`, warning dialog 60 s before (*Stay signed in* / *Sign out now*), then `idleLogoutAction` (audit LOGOUT_IDLE) → `/login?reason=idle` with a notice; other tabs follow (`smis-signed-out`). While active it POSTs `/api/session/ping` about once a minute (`touchSession`) so typing marks without saving never counts as idle. Server: `getCurrentUser` deletes a session whose `lastSeenAt` is older than the setting + 1 min grace (`sessionIdle`, `src/lib/idle.ts`, tested); last-seen written each minute while the setting is on. `use-draft` skips its leave-page prompt while signing out (drafts kept). **Closing the browser signs out** (owner 2026-11-29): the session cookie has no expiry (browser-session cookie; server session still 12 h max), and `IdleGuard` keeps a tab heartbeat (localStorage `smis-tabs-alive`, every 5 s) + a per-tab mark (sessionStorage `smis-tab`, set by `components/mark-tab.tsx` on the sign-in pages); a tab opening with no mark and no other tab alive in the last 15 s → `closedLogoutAction` (audit LOGOUT_CLOSED) → `/login?reason=closed`. Reload / new tab while another is open stay signed in.
- **Backup (Settings → Backup, `backup.manage`)**: last backup (who/when, warning after 7 days) and downloads `/api/backup?part=records` (every table as gzipped JSON `smis-export-v2`, StoredFile without `data`) + `?part=files&n=` (`smis-files-v1`, file contents base64, parts ≤ ~3 MB by `fileParts` in `src/lib/backup.ts`, tested; `backupFileParts` in `src/server/backup.ts`) — so each response stays under Vercel's 4.5 MB. Audited BACKUP_DOWNLOAD. Round trip verified (counts + file sha256). **Reality: Supabase org is on the free plan (no restorable daily backups) and `.github/workflows/backup.yml` fails nightly — its secrets (PROD_DATABASE_URL, BACKUP_S3_URI, AWS_*, BACKUP_GPG_*) were never set**; the page says so. No restore-from-JSON tool yet.
- **QR verification on report cards** (owner 2026-12-01, against fake/altered cards): every printed card (S1–S4 page 2 bottom right, S5–S6 beside the comments, general card at the end) carries a QR code (`qrcode` npm, `src/server/reports/verify.ts` + `qr-block.tsx`) → `<APP_URL or VERCEL_PROJECT_PRODUCTION_URL>/verify/<token>`. `ReportCardIssue` (student × exam, random 128-bit `token` from `newToken` in `src/lib/report-verify.ts`, stable across reprints; `snapshot` = what was printed: student, exam, columns, rows, summary; `timesIssued`, `lastIssuedAt`, `verifiedCount`) — `issueTokens` before rendering, `recordIssues` after. Public page `app/verify/[token]` (no sign-in, noindex): green "Genuine report card" + official copy to compare with the paper, or red "Not a genuine report card" for unknown/malformed codes; shows last printed date and reprint count. Tested: QR decoded from the PDFs (jsQR), pages match the printed marks, fake codes rejected.
- **Menus follow permissions** (`src/lib/nav.ts` + `navFor`); every menu item's perms match its page's `requirePage`; Settings redirects
  to the first tab a user may open. Verified per role by opening every visible menu link.
- **Headteacher's signature** (Settings → School profile card; `components/signature-field.tsx`: draw on a pad or upload a photo — paper removed + trimmed in the browser by `src/lib/signature.ts`; actions `saveHeadSignature` / `removeHeadSignature`): private `StoredFile` category `SIGNATURE` (only `settings.manage` may open it, no-store), `SchoolSetting.headSignatureFileId`; printed via `loadHeadSignature()` (pdf-kit) on the S1–S4 card, A-Level card, standard card and leaving documents; switch `reportTemplate.printHeadSignature` (default on).
- **Favicon / app icon:** `/api/icon?size=` (school logo via sharp, fallback "BO" badge; `/favicon.ico` rewritten to it in `next.config.ts`; icon tags in `src/app/layout.tsx` metadata).
- **Fees & finance, HR/payroll, library, inventory, welfare/discipline, transport, communication, reports, settings, audit, backup, portals** — from phases 4–6 (see docs).

## 8. Live data state (2026-11-22, after the owner's second bulk delete)

- **2026-11-22: owner found an error in the imported data and asked to delete it** ("Students, parents and exam", backup first).
  Deleted in one SQL transaction (audit log `BULK_DELETE_STUDENTS`): 1,082 students and everything linked (subjects, enrolments,
  results, confirmations…), 876 parents, the exam "Beginning of term 3" (1 mark), the 6 activity chapters of Term 3, and the 10 student import batches.
  **Backup kept inside the database: schema `backup_20261122`** (copies of Student, Guardian, StudentGuardian, StudentSubject, Enrollment,
  Exam*, Mark, results, ActivityScore, LearningActivity, ImportBatch, … taken just before the delete; no API access). Drop it once the owner no longer needs it.
- (Earlier, 2026-11-20: first bulk delete of 1,096 demo-era students and 2 exams, no backup.)
- Kept: 75 staff, 231 teacher allocations (2026), 6 classes, 20 streams, 32 subjects (A-Level paper counts set), comment bank, settings,
  headteacher name, staff logins (only 2 staff have logins), no fees data, no houses/clubs yet.
- Next for the school: re-import the corrected student list, create the exam, create teacher logins, assign class teachers, add activity chapters.

## 9. Pending / next ideas (not started unless the owner asks)

- **Owner's focus (2026-11-22): students, parents, staff and academics** — prioritise these over finance/operations modules.
- **Comparison with schoolmonitorug (owner's screenshots, 2026-11-22; nothing built yet).** Gaps in the focus areas, suggested order:
  1. Next term fees on the report card. 2. ✅ Clubs & Houses (lists + membership) — built 2026-11-22 with ✅ Quick registration and ✅ Confirm students (owner's order: 4, 2, 1). 3. CBC non-academic assessment (projects, games & sports,
  clubs, co-curricular, values exhibited) printed on the card — needs a sample card from the owner. 4. Students: Confirm Students (per term),
  export all photos as zip, quick registration, LIN page. 5. Staff: hours taught (from timetable). 6. Parents: sibling/family view, SMS keys,
  check portal. Lower priority: hostels/dormitories, automatic timetable generator. Still to see: System Reports menu, their parent features.

- **Agreed order (owner said "we go as your order"):** ✅ report readiness tracker → ✅ activity scores from Excel → ✅ subject order on report cards → combined BOT+MOT+EOT card (**only if the owner wants it — ask**) → students: ✅ results history on profile → ✅ data clean-up check → ✅ enrolment statistics (EMIS) → **next: student documents** (needs a migration for document records; files via `saveUpload`).

- Termly report combining BOT + MOT + EOT on one card (if wanted).
- ✅ A-Level report in the school's format (built 2026-11-20). Open: DOS to confirm the UACE grading rules; Sub-ICT assumed 2 papers.
- Confirm admission-number / "Reg Number" format on the card.
- Other modules the owner may pick next: fees, attendance, parent portal, SMS (needs Africa's Talking keys), enrolment statistics (EMIS),
  student documents, siblings/family view, data clean-up assistant.
