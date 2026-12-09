# Administrator manual

For the System Administrator, Headteacher and Director of Studies.

## First sign-in

1. Go to https://smis.bishopogez.com and sign in as `admin` with the temporary password from setup. You must choose a new password (8+ characters, letters and numbers).
2. **Settings → School profile:** check name, motto, address, phone (+256 772 314 931), email (ogezhigh@gmail.com), website, UNEB centre numbers, headteacher's name; upload the school logo (PNG/JPG) — it is also used as the browser-tab and phone home-screen icon. Set the report-card options and the report footer.

## Before go-live (checklist)

| # | Where | What |
|---|---|---|
| 1 | Settings → Years & terms | Confirm the academic year and the three term dates (opening, closing, next term begins — printed on report cards). Make the correct term **current**. |
| 2 | Settings → Classes & streams | S1–S6 exist with stream "A". Add/rename streams (e.g. A, B or East, West) and set capacities. Class teachers are set here after staff are registered. |
| 3 | Classes & Subjects | **A-Level rule:** each S5–S6 student takes **3 principal subjects**, **General Paper** and **either Sub-Maths or Sub-ICT** (not both); combinations must follow this and the system refuses anything else. |
| 3a | Classes & Subjects → Subjects by class | For each O-Level subject choose **Compulsory**, **Optional** or **Not offered** in S1, S2, S3 and S4 (e.g. compulsory in S1–S2, optional in S3–S4). New and promoted students get the compulsory subjects of their class; optional ones are ticked per student in Bulk edit or on the profile; not-offered ones cannot be given. After changing settings, **Update students' subjects** adds missing compulsory subjects and removes not-offered ones (kept if they already have marks); optional choices are never changed. |
| 3a2 | Combinations & streams (S5–S6) | Each A-Level combination has a **category**, *Arts* or *Sciences* (Classes & Subjects → combination → Edit). Each S5/S6 stream says which category it holds (Settings → Classes & streams → Edit stream → *Combinations in this stream*; streams named ARTS / SCIENCE are recognised automatically). A student is placed in the stream of their combination's category whenever the combination is set — registration, Quick registration, import, Bulk edit, the profile's *Change subjects* and promotion to S6. *Move them to the right stream* (Classes & Subjects) fixes students already registered. |
| 3b | Classes & Subjects | Set the **Report order** tab (the order subjects print on report cards and broadsheets: ▲ / ▼, then *Save order*). Check subjects, categories (compulsory/elective for O-Level; principal/subsidiary for A-Level), weights and A-Level combinations. |
| 1b | Settings → School profile → Headteacher's signature | *Draw the signature* with a finger or mouse on the pad, or *Upload a photo of it* (signed with a dark pen on white paper; the paper is removed automatically), press *Use this signature*, then *Save signature*. It prints above the headteacher's signature line on all report cards and on leaving documents. The image is private (only administrators can view it). *Remove signature* takes it off; the Report card template switch turns printing off without deleting it. Replace it when the headteacher changes. |
| 3c | Settings → Years & terms | **Current year and term:** the badge at the top of every page (e.g. *2026 · Term 3*) shows where the school is working; admins click it to switch. Choose the year, then the term, and *Switch* (marks, attendance, activity scores, subjects, allocations, fees and report-card dates follow it; you can switch back). **New academic year** creates the year with Terms 1–3 in one step (dates suggested from the previous year; *Next term begins* filled in automatically) and can copy the teacher allocations. *Years at a glance* shows for each year its terms, students enrolled, students with subjects, allocations, fee structures and exams, with warnings. To move to a new year: create it → while the old year is current, **promote** each class into it → check allocations and fees → switch to its Term 1. *Delete year* removes a year made by mistake (only while nothing uses it). |
| 4 | Settings → Grading & ranking | **The DOS must confirm** the grading bands and ranking rules. Seeded: O-Level competency scale A–E (average ranking) and a legacy D1–F9 scale; A-Level principal A–F (6–0 points) and subsidiary O/F (1/0); A-Level ranked by points. Ties share a position (1, 1, 3). Absent papers are left out of averages. Best 12 per class / best 3 per stream. |
| 5 | Settings → Lists & templates | Exam types, payment methods, departments, SMS/email templates. |
| 6 | Staff | Register staff (or import from Excel), then create login accounts from each staff profile with the right roles. |
| 7 | Classes & Subjects → **Allocation grid** | For each class: subjects down the side, streams across — pick the teacher in each cell (the number after a name is their current load), set each stream's **class teacher** in the top row, use *→ all streams* to copy a row, then *Save*. *Copy from <last year>* fills empty cells at the start of a new year. (The list view and Excel import still work.) Teachers can only enter scores, marks and attendance for their allocations — Academics → Enter Scores lists only these. |
| 8 | Students | Import students from Excel (Excel Imports → Student registration template) or register individually. Check subjects on a few profiles. |
| 9 | School Fees → Fee structures | Enter fees per class for day and boarding students; then *Issue term invoices*. Import opening balances (Excel Imports → Fees opening balances) **once**. |
| 10 | Parents | Create parent portal accounts from the student or guardian pages and give parents their username and temporary password. |

**Theme colour (Settings → School profile → Theme colour):** choose the school's colour — one of the colours found in the crest, a suggestion, or *Any colour* — watch the preview, then *Save theme colour*. The menu bar, buttons, links and the sign-in page change for everyone; the system makes lighter and darker shades so text stays readable. Pick *Royal blue (default)* to go back. The sign-in page shows the crest, school name and motto from the school profile, and — under the form — the **support contact** (Settings → School profile → *Support contact name* and *Support phone*: the system administrator who helps people sign in). Leave them empty to show no number.

**Term closing and next term dates (Settings → Years & terms, top card):** choose the term, set *This term closes on* and *Next term begins on* (or click the suggested date = start of the following term), and *Save dates*. These are the dates printed at the bottom of every report card; change them any time.


## Users, roles and permissions

* **Automatic sign-out (Settings → Users):** everyone is signed out after the chosen time without activity (5 minutes by default; 10, 15, 30, 60 minutes or off). One minute before, a box asks *Are you still there?* — *Stay signed in* keeps working. Typing, clicking or scrolling counts as activity, also in other open tabs. After signing out the sign-in page says why; unsaved marks stay on the device and come back after signing in. **Closing the browser** (all the system's tabs) also signs out: the next visit asks to sign in again.

* **Staff logins (Staff → Staff logins):** every staff member with their login status. *Create login* — you type the **username and password** and tick the roles (Teacher is pre-ticked for teaching staff). *Create logins for everyone without one* — usernames are made as **first.last** and everyone gets the starting password you type. *Set password* gives someone a new password (e.g. if they forgot it). By default **"Must change the password at first sign-in"** is ticked, so each person chooses their own password the first time; anyone can change their password later with the key icon at the top. *Disable* stops a person signing in.
* People only see the menus and pages their roles allow (e.g. a subject teacher sees Dashboard, Students, Staff, Classes & Subjects, Enter Scores, Timetables, Examinations, Attendance, Assignments, HR/leave and Announcements). To give or take away access, change their roles (Settings → Users) or what a role may do (Settings → Roles & permissions).

* **Settings → Users:** create staff accounts, assign one or more roles, reset passwords (a temporary password is shown once — the user must change it), deactivate leavers (signs them out immediately). Only a System Administrator can grant the administrator role.
* **Settings → Roles & permissions:** each role is a set of permissions. Edit roles to fit how the school works (e.g. give the Deputy fee-viewing rights). Create new roles (e.g. *Matron*). The System Administrator role always has every permission.
* Sensitive permissions: `hr.sensitive` (salaries, bank, TIN/NSSF), `welfare.confidential` (counselling and medical), `fees.reverse` (reversals and scholarships), `finance.approve` (vouchers), `marks.approve` (approve and correct marks), `backup.manage`.

## Termly cycle

1. **Start of term:** make the term current; copy fee structures from the previous term and adjust; issue term invoices; publish the term calendar and announcements.
2. **Examinations (DOS):** Examinations → New examination (type, term, classes; subjects are added automatically). Give two maximum marks: **O-Level (S1–S4)** — 80 for end of term, because Activities of Integration add the other 20 — and **A-Level (S5–S6)**, normally 100 (A-Level has no activities). Examinations are **always open for marks entry** — teachers can enter and correct marks at any time; there is no open/close step and no DOS approval (unless approval is switched on in Settings). *Publish results* makes results and report cards visible to parents and students (*Unpublish* hides them again). **Edit** (on the list or the exam page) changes the name, type, term, dates and **classes** — added classes get their subjects with the exam's usual maximum mark; a class with marks cannot be removed. **Delete** removes an exam; if it has marks you must type its name to confirm, and its marks and results are deleted too. Teachers enter or import marks. **By default marks need no DOS approval**: saved marks count straight away, and printing report cards automatically refreshes the results with the latest marks. (To require approval, tick *Marks need DOS approval* in Settings → School profile; teachers then submit and the DOS approves or returns each mark sheet.) *Generate results* to see rankings and broadsheets. Class teachers, DOS and Headteacher write comments. *Publish* → parents and students can see results and download report cards; optionally *Notify parents*.
3. **S1–S4 report cards (competency-based, every exam — BOT, MOT, EOT):** teachers record Activities of Integration during the term (Academics → Enter Scores → Activity scores) and the EOT paper under Enter Scores → End of term scores. Set the EOT exam papers **out of 80** (or 100 — marks are converted to /80). S1–S4 report cards for any exam print in the school's two-page format: page 1 lists each subject's chapters, scores out of 3, average, identifier, descriptor, competency remark and subject teacher; page 2 ("Summary of … Performance") shows *Out of 20* (average ÷ 3 × 20) + *the exam out of 80* (e.g. BOT/80, EOT/80 — papers out of 100 are scaled) = *Total (100%)* with the grade (A 90–100, B 80–89, C 60–79, D 50–59, E 0–49), the class-teacher and head-teacher comments and the term dates. A subject with chapters but no scores counts 0/20; a subject with no chapters shows its EOT mark only. No positions are printed. The format can be switched off in Settings → School profile → Report card template. Identifier bands and grade descriptors are editable in Settings → Grading & ranking.
4. **S5–S6 report cards (the school's A-Level format):** every A-Level subject is sat as **2 papers (P/1, P/2)** except **General Paper and Sub-Maths (1 paper, S/1)** — change the number in Classes & Subjects → Edit subject → *Number of papers*. On the marks page a two-paper subject shows tabs *Paper 1 / Paper 2*: teachers enter (or import from Excel — one template per paper) each paper separately. The card lists each subject's papers with a column for every exam of the term up to the one printed (B.O.T, E.O.T…), the **average** (an exam with no mark counts 0, rounded), the **paper grade** D1–F9 (D1 80–100, D2 70–79, C3 65–69, C4 60–64, C5 55–59, C6 50–54, P7 40–49, P8 30–39, F9 0–29; editable in Settings → Grading & ranking, scale *A-Level Paper Grades*), the **subject grade** (principal: all papers D1/D2 → A 6 pts, worst paper C3 → B 5, C4 → C 4, C5 → D 3, C6 → E 2, P7/P8 → O 1, any F9 → F 0; subsidiary: every paper C6 or better → O 1, otherwise F 0), a comment per paper, the subject teacher's initials and **TOTAL POINTS**, then the grading scale, points key, comments, term dates and the red stamp notice, with the school crest as a watermark. A paper with no mark while the other paper has one counts 0 (F9). Results, rankings and analysis for an exam use that exam's papers with the same grading. **The DOS should confirm these grading rules.** Switch: Settings → School profile → Report card template.
4. **Before printing — Readiness (Examinations → exam → Readiness, also on Report Cards):** percentage of exam marks, activity scores (S1–S4) and class-/head-teacher comments done; a **Teachers to follow up** list (what each teacher still owes, e.g. *English S1 A: 3 mark(s) missing*, *Biology S1 B: no activity chapters*); and per class every stream × subject with the teacher and a coloured progress bar (green complete, amber partly done, red not started). Click a bar to open that mark sheet; *Only what is incomplete* hides finished work.
5. **Combined term result:** create a *Term Final* exam marked as combined, choose component exams and weights (e.g. BOT 20, MOT 20, EOT 60). Approve the components' marks, then generate the combined results.
6. **Corrections after approval:** DOS opens the mark sheet → *Correct marks* → must give a reason; every change is in the audit log.

## End of year

1. Create the next academic year and its terms (Settings → Years & terms).
2. Students → **Promote**: choose the class and the new year; each student can be promoted, repeat, graduate (S4 leavers / S6) or be skipped. Previous classes stay in the student's history and past results keep their original class.
3. Make the first term of the new year current.
4. UNEB: create candidate records for S4/S6, record index numbers and practical dates.

## Finance controls

* Payments, invoices, reversals, adjustments and the audit log **cannot be edited or deleted** (enforced by the database). Mistakes are corrected with a **reversal** (with reason) and a new payment, or an **adjustment**.
* Non-cash payments require the bank/MoMo/cheque reference; the same reference cannot be recorded twice.
* Payment vouchers: requested by the bursar, approved by the Headteacher (a person cannot approve their own voucher), then marked paid. Rejected/voided vouchers stay on record.

## Audit and security

* Settings → **Audit & logins**: every create/update/delete, approvals, payments, reversals, imports, report downloads and sign-ins (with IP address). Five failed sign-ins lock an account for 15 minutes.
* Review termly: who has admin/bursar/DOS roles; deactivate staff who have left (Staff → status *Exited* also disables their login).

## Messaging

Set up SMS/email/WhatsApp credentials (see EXTERNAL_SERVICES.md). Until then, messages are recorded as *NOT CONFIGURED*. Optional automatic SMS on payment and on absence: Settings → School profile → Automatic notifications.

## Backups

See BACKUP_AND_RECOVERY.md. Every night the system emails a copy of all records and uploaded files to the school mailbox (subject *SMIS nightly backup* — do not forward it), and, once its two settings are added on GitHub, keeps a full encrypted database copy for 90 days. Settings → Backup shows the last nightly email and offers a full data export for offline safekeeping (contains personal data — store securely).


## Online applications (new entrants)

Students → Add students → **Online applications** (needs *students.manage*). Tick *Accept online applications*, set the entry year, an optional closing date and a note for parents, then share the link `<site>/apply`. The public form only accepts S1 and S5, limits each internet connection to 6 applications an hour, refuses a second application for the same child, and stores the uploaded files privately (only office staff can open them). Untick the box when admissions close. Every step (application received, invited, decisions, admitted) is in the audit log. The admissions poster (`/api/poster/applications?format=png|pdf`, *students.manage*, audited PRINT_POSTER) is generated from the current settings; the picture uses the Poppins font (SIL Open Font License, files in `src/server/reports/fonts`).


## Email

Email is sent through the school Gmail account (ogezhigh@gmail.com) with a Gmail **app password** (Google Account → Security → 2-Step Verification on → https://myaccount.google.com/apppasswords). The settings live in Vercel → bishop-ogez-smis → Settings → Environments → Production: `SMTP_HOST` smtp.gmail.com, `SMTP_PORT` 587, `SMTP_USER`, `SMTP_FROM`, and `SMTP_PASSWORD` (secret). After changing them, redeploy. Check it any time on **SMS / Email / WhatsApp → Connections → Send test email**. If Google says the password is not accepted, create a new app password and replace `SMTP_PASSWORD`. Gmail allows about 500 emails a day.

## Report cards sent to parents

Report Cards → *Send to parents* (`/report-cards/send`; needs *communication.send* and *reportcards.generate*). Each learner × exam gets one `ReportCardShare` row with a random 128-bit token; the public link `<site>/card/<token>` (no sign-in) renders that one card on demand, works for 120 days (sending again extends it) and counts openings by people who are not signed-in staff (audited OPEN_REPORT_CARD_LINK). Email uses the SMTP settings (PDF attached; every message is in the message log with its real outcome; audited EMAIL_REPORT_CARDS), four cards per server call so each call stays under Vercel's 60-second limit. WhatsApp is click-to-chat from the school's own WhatsApp (free). Deleting a student or the exam removes their links.
