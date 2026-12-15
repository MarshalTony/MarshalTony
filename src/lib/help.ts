/** Page help shown by the "Help" button in the top bar: a few plain steps for the page you are on. */
export type HelpTopic = { title: string; steps: string[]; tips?: string[] };

/** Ordered: the first pattern that matches the current path wins (most specific first). */
export const HELP: [RegExp, HelpTopic][] = [
  [/^\/dashboard/, {
    title: "Your dashboard",
    steps: [
      "The big buttons at the top (Quick tasks) are the jobs you do most — tap one to go straight there.",
      "Teachers: “My mark sheets” shows how many marks you have entered for each class and subject; “My class” shows today's register and your report comments.",
      "Office and DOS: “Today's register” and “Examinations this term” show what is done and what is still missing.",
      "Use the menu on the left (☰ on a phone) for everything else.",
      "On a phone: the blue card “Put the school system on your home screen” adds an icon to the phone (Android: tap Add; iPhone: Share → Add to Home Screen). The sign-in page has the same button.",
    ],
  }],
  [/^\/attendance/, {
    title: "Daily register",
    steps: [
      "Take register opens on your class and today's date. Change the stream or date at the top and press Apply if needed.",
      "Everyone starts as P (present). Tap A for absent, L for late, E for excused (sick bay, permission).",
      "Type a remark if useful (e.g. “sick at home”).",
      "Press Save register at the bottom. You can correct it and save again the same day.",
    ],
    tips: ["Office: the Today tab shows which streams have not taken the register, and who is absent with the parent's phone number.", "Learners absent 3 days in a row are flagged — call the parent."],
  }],
  [/^\/scores/, {
    title: "Enter scores",
    steps: [
      "Choose Activity scores (S1–S4 chapters, out of 3) or Exam scores (the term's exams).",
      "Pick the class, subject and term (the office/DOS first picks the teacher).",
      "Type the marks. Use ABS for a learner who missed the exam. Changed boxes turn amber.",
      "Press Save. Your typing is kept on this device even if the internet goes off — save again when it is back.",
    ],
    tips: ["You only see the classes and subjects you are allocated. Ask the DOS if one is missing.", "Activity scores: Fill empty remarks writes a competency remark for each learner from their chapter scores (strongest and weakest topic) — edit any, then Save. Remarks left empty are written automatically on the report card.", "Don’t want to type? Under each remark, + Pick a remark or skill… adds a ready remark (e.g. “Cooperates well with others.”) or a generic skill (“shows teamwork skills”); pick several, or ✕ Clear this remark. The DOS keeps both lists in the Comment Bank.", "Prefer Excel? Download the template, fill it and upload it on the same page."],
  }],
  [/^\/exams\/sets/, {
    title: "Exam sets",
    steps: [
      "For each class, switch on the exams that count this term (B.O.T, M.T, E.O.T, Mock).",
      "When several are switched on, the report card shows each one and their average.",
      "Press Save. Report cards and score sheets follow these switches straight away.",
    ],
  }],
  [/^\/exams\/[^/]+\/readiness/, {
    title: "Readiness — is everything in before printing?",
    steps: [
      "Each row is a class × stream × subject with how many marks, activity scores and comments are in.",
      "Red/amber rows still have gaps; the teacher's name tells you whom to follow up.",
      "Click “who?” to see exactly which learners are missing a score, then print or export that list.",
    ],
  }],
  [/^\/exams\/[^/]+\/comments/, {
    title: "Report card comments",
    steps: [
      "Pick the class and stream. Each learner's average is shown next to the comment box.",
      "Type a comment, or use “Fill empty comments from the comment bank” to give everyone without a comment a suitable one.",
      "Change any comment you like, then Save.",
    ],
  }],
  [/^\/exams\/[^/]+\/marks/, {
    title: "Marks sheet",
    steps: ["Type the marks for each learner; ABS for absent.", "A-Level subjects have a tab per paper (P/1, P/2).", "Press Save. Saved marks go straight onto the report card."],
  }],
  [/^\/exams\/[^/]+/, {
    title: "An examination",
    steps: [
      "Marks: open a class and subject to enter or check marks.",
      "Readiness shows what is still missing; Results and Analysis appear once marks are in.",
      "Publish makes results visible to parents and students in their portal.",
    ],
  }],
  [/^\/exams/, {
    title: "Examinations",
    steps: [
      "Create an exam once per term per type (e.g. End of Term): choose the term, type and classes.",
      "Teachers then enter marks under Enter Scores — the exam is always open for marks.",
      "Open an exam for Readiness, Results, Analysis and Comments. Exam sets decides which exams count on the report card.",
    ],
  }],
  [/^\/report-cards\/send/, {
    title: "Send report cards to parents",
    steps: [
      "Choose the report (exam), the class and the stream, then Show.",
      "By email: press Email N cards. Each main parent with an email gets their own child's card as a PDF, plus a private link. Keep the page open until it says sent.",
      "By WhatsApp: press the green WhatsApp button beside each parent — WhatsApp opens with the message and the link ready; press Send there.",
      "Opened shows when a parent has opened the link. Red rows failed — check the parent's email address and press Email again.",
    ],
    tips: ["Each link opens only that learner's card and works for 120 days. Sending again extends it.", "The card is made from the latest saved marks each time it is opened, with the same QR code as the printed card.", "Parents without email or phone: add them on the parent's record (Parents & Guardians)."],
  }],
  [/^\/report-cards/, {
    title: "Print report cards",
    steps: [
      "Choose 1. Year → 2. Term → 3. Report (the exam) → 4. Class → 5. Stream (or All streams).",
      "Press Generate report cards — one PDF opens with every learner's card. Print it double-sided for S1–S4 (2 pages each).",
      "For one learner, search their name under One student.",
    ],
    tips: ["Send to parents (beside Generate) emails each parent the card or sends it by WhatsApp.", "Progressive report (beside Generate) puts every exam of the term side by side for each learner, with averages, change and a chart.", "Check Readiness first so no marks or comments are missing.", "Every card carries a QR code — anyone can scan it to confirm the card is genuine."],
  }],
  [/^\/comment-bank/, {
    title: "Comment Bank",
    steps: ["Write ready-made comments for each grade or average range.", "Teachers fill empty comments from the bank on the comments page, then adjust them."],
  }],
  [/^\/students\/new/, {
    title: "Register a student",
    steps: [
      "Fill in Personal details (surname, first name, sex, date of birth), then the class and stream.",
      "Leave Admission number blank — it is given automatically.",
      "Add the parent/guardian's name and phone (start with 07…).",
      "Under Home: the country (Uganda is already chosen), then District → County → Sub-county → Parish → Village (LC 1) — each list shows only the places inside the one above. Not in the list? Choose “Not in the list — type it…”.",
      "Press Register student. Subjects for the class are added automatically.",
    ],
    tips: ["Many new students? Use Add students → Quick registration (a grid, paste from Excel) or Import."],
  }],
  [/^\/students\/applications\/[^/]+/, {
    title: "One application",
    steps: [
      "Check the child's details, results and the documents (click a document to open it full size).",
      "Call the parent with the button. Invite for interview saves the date and time — tell the parent on the phone.",
      "After the interview: Admit (choose the stream) creates the student with an admission number, subjects, parent and photo. Or Waiting list / Not admitted.",
      "Write anything useful in Office note (calls made, interview score).",
    ],
  }],
  [/^\/students\/applications/, {
    title: "Online applications",
    steps: [
      "Tick “Accept online applications”, set the entry year and closing date, then Save. Share the link shown (WhatsApp, posters, radio).",
      "Poster for WhatsApp (a picture to share on WhatsApp, Facebook or status) or Poster to print (A4): both show your closing date, note and contacts, and a QR code that opens the form. Save the settings first so the poster has them.",
      "New applications appear under New. Open one, check it and call the parent.",
      "Invited for interview lists everyone with their interview time; Excel list prints it for the interview day.",
      "Admit creates the student record; the application then shows the admission number.",
    ],
    tips: ["Untick “Accept online applications” when admissions close — the form then says applications are closed."],
  }],
  [/^\/students\/id-cards/, {
    title: "ID card check",
    steps: [
      "Choose a class (and stream) and press Show — or leave “All classes” for the whole school. The Staff tab does the same for staff.",
      "“Need a card” lists everyone without a valid printed card: never printed, lost/damaged, or expired.",
      "Print … — card size (or 8 per A4) prints only those who need a card and already have a photo.",
      "Those without a photo are listed too: Add photo, then print them.",
    ],
    tips: ["After printing, the list empties by itself — the printed cards now count as valid.", "An expired card is replaced automatically with a new card and new QR code when printed."],
  }],
  [/^\/students\/quick/, {
    title: "Quick registration",
    steps: ["Choose the class and stream.", "Type one student per row (surname, first name, sex are enough) or paste columns from Excel into the first Surname box.", "Press Register — nothing is saved if a row has a problem; the problem rows are listed."],
    tips: ["Home district, Sub-county, Parish and Village (LC 1) are at the end of each row: the boxes suggest names from Uganda's list; any capitals are fine and the county is filled in on saving."],
  }],
  [/^\/students\/photos/, {
    title: "Student photos",
    steps: ["Choose a class (tick Missing photos only to see who still needs one).", "Tap a student's card and choose or take a photo — it is saved at once.", "Photo day: name each file with the admission number and use Upload many."],
  }],
  [/^\/students\/signatures/, {
    title: "Student signatures (for ID cards)",
    steps: ["Choose the class and stream.", "The learner signs on the pad (or take a photo of a signature on white paper).", "Press Save & next — the next learner without a signature comes up."],
  }],
  [/^\/students\/parents/, {
    title: "Parent contacts",
    steps: [
      "Choose the class (and stream).",
      "Type each learner's main parent: name, relationship, phone and email. Use the chip No email to see only those still missing.",
      "Press Save — only the yellow (changed) rows are saved. Report cards are emailed to this email, WhatsApp goes to this phone.",
    ],
  }],
  [/^\/students\/bulk/, {
    title: "Bulk edit",
    steps: ["Filter the class, change cells directly in the table (subjects, house, day/boarding…).", "S5–S6: tick the subjects and the combination follows (e.g. Literature, Entrepreneurship, Geography + Sub-ICT → LEG/ICT), with the Arts or Sciences stream.", "Press Save changes — only the changed rows are saved."],
    tips: ["The last columns are the home: district, sub-county, parish, village (LC 1) — the boxes suggest names from Uganda's list and the county is filled in on saving. Learners from outside Uganda: change the country on their Edit page."],
  }],
  [/^\/students\/[^/]+/, {
    title: "Student profile",
    steps: [
      "Everything about one learner: details, parents, subjects, results history, attendance this term, fees (office), ID card.",
      "Edit changes details; Change subjects changes this year's subjects (S5–S6: the combination and stream follow the subjects).",
      "Print full profile gives a PDF; the ID card panel prints or replaces the ID card.",
    ],
  }],
  [/^\/students/, {
    title: "Students",
    steps: [
      "Type in the search box to find anyone by name, admission number or parent's phone.",
      "Use Class, Stream, Sex and More filters, then press Search.",
      "The buttons Active / Left school / Deleted … show learners by status.",
      "Print list prints class lists and Student ID cards — choose the class, stream and sex inside it, and PDF or Excel; Add students registers new ones.",
    ],
  }],
  [/^\/staff\/logins/, {
    title: "Staff logins",
    steps: ["Create login gives one staff member a username and starting password.", "Tell each person their password in person; they must change it at first sign-in."],
  }],
  [/^\/staff\/[^/]+/, {
    title: "Staff profile",
    steps: ["Details, teaching load, qualifications and leave.", "Staff ID card panel: print the card, or report it lost/damaged and print a replacement."],
  }],
  [/^\/staff/, {
    title: "Staff",
    steps: ["Search by name, staff number or position; filter by department or status.", "Register staff adds a person (leave Staff number blank for an automatic one).", "ID cards prints staff ID cards for the list."],
  }],
  [/^\/academics\/topics/, {
    title: "Curriculum topics",
    steps: [
      "Choose the class and subject; the topics of the syllabus are listed by term.",
      "+ Add topic: type it as written in the NCDC syllabus, choose the term, and add learning outcomes if you wish.",
      "Upload from Excel loads every class and subject at once (Class, Subject, Term, Topic, Learning outcomes). The template lists what is saved, so you can download, correct and upload again.",
      "Teachers then pick these topics when they add an Activity of Integration chapter.",
    ],
  }],
  [/^\/academics\/coverage/, {
    title: "Topic coverage",
    steps: [
      "Choose the term and class.",
      "Each subject shows its topics for the term: ✓ assessed (with the number of scores) or ○ not assessed yet, plus the subject teachers.",
      "A chapter counts when the teacher picked the topic or gave the chapter the same name.",
    ],
  }],
  [/^\/academics/, {
    title: "Classes & Subjects",
    steps: [
      "Subjects by class: which subjects are compulsory or optional in each O-Level class.",
      "Allocation grid: tick which teacher teaches which subject in which stream — teachers only see what is allocated to them.",
      "Report order: the order subjects are printed on report cards.",
      "Curriculum topics and Topic coverage: the syllabus topics per class and term, and which have been assessed.",
    ],
  }],
  [/^\/fees\/students\/[^/]+/, {
    title: "A student's fees",
    steps: ["Receive payment: type the amount, method and reference, then Record payment & issue receipt.", "The receipt opens as a PDF to print.", "Mistakes are corrected with Reverse or Adjustment — payments are never deleted."],
  }],
  [/^\/fees/, {
    title: "School Fees",
    steps: ["Find student: type a name or admission number to open their account and receive a payment.", "Issue term invoices bills a whole class for the term from the fee structure.", "Outstanding balances lists who owes, for reminders."],
  }],
  [/^\/imports/, {
    title: "Excel imports",
    steps: ["Choose what to import and download the template — keep the column headings.", "Fill it in Excel and upload it. Every row is checked first; problems are listed with the row number.", "Nothing is saved until you confirm."],
    tips: ["Student import: the Home columns (country, district, county, sub-county, parish, village) are optional — names are matched to Uganda's list in any capitals, and ones not in the list are kept as written."],
  }],
  [/^\/settings\/grading/, {
    title: "Grading",
    steps: [
      "How S5–S6 subjects are graded: UNEB paper method (paper grades D1–F9 decide the subject grade A–F) or Percentage scale (the subject's % on the A-Level Principal / Subsidiary scales). Choose one and press Save.",
      "Each scale says Used or Not used, so you know which one changes the report cards. Edit a scale to change its grades, ranges, points or remarks.",
      "Report cards, results, score sheet, analysis and the progressive report follow the change the next time they are opened or printed.",
    ],
  }],
  [/^\/settings/, {
    title: "Settings",
    steps: ["School profile: name, crest, contacts, headteacher's signature, theme colour, report card options.", "Years & terms: current term, term closing and next-term dates.", "Users: logins, passwords, automatic sign-out. Backup: a copy is emailed to the school every night; download one weekly as well."],
  }],
  [/^\/uneb\/check/, {
    title: "UNEB registration check",
    steps: [
      "Choose UCE (S4) or UACE (S6) and the year. Every candidate with something missing is listed, red = must fix, △ = warning.",
      "Create the missing records makes a UNEB record for every S4/S6 student who has none; Update their subjects copies changed subjects.",
      "Use the links on each row (Edit details, Add photo, Change subjects) and come back — the list shrinks as you fix things.",
      "When it says everyone is ready, register them on the UNEB portal.",
    ],
  }],
  [/^\/uneb\/results/, {
    title: "UNEB results",
    steps: [
      "When UNEB releases the results, type each candidate's grade in the box for each subject (only registered subjects have a box).",
      "UCE: A–E (or D1–F9) and the overall result (e.g. Division 1). UACE: principal A–F/O, subsidiary O/F or 1–9 — points add up by themselves.",
      "Wrong grades turn red and must be fixed before saving. Press Save results.",
      "Or download the Excel template (“—” = subject not taken), fill it and upload it.",
    ],
  }],
  [/^\/uneb\/analysis/, {
    title: "UNEB results analysis",
    steps: ["Grade counts and % credit / pass per subject, overall results, best candidates and a year-by-year comparison.", "Print it for the board or staff meeting; Results list gives every candidate's grades in Excel or PDF."],
  }],
  [/^\/uneb/, {
    title: "UNEB candidates",
    steps: ["Choose the exam and year. Create candidate records makes one for every S4 (UCE) or S6 (UACE) student with their subjects.", "Edit a candidate for the UNEB index number, status and registration fee; practical dates per science subject.", "Then use Registration check before registering on the UNEB portal, and Results / Analysis when results come out."],
  }],
  [/^\/timetable/, { title: "Timetables", steps: ["Choose a stream or teacher to see the week.", "The office adds periods: day, time, subject and teacher."] }],
  [/^\/guardians/, { title: "Parents & guardians", steps: ["Search parents by name or phone.", "Open one to see all their children at the school and their contacts."] }],
  [/^\/announcements/, { title: "Announcements & calendar", steps: ["Read school notices and upcoming dates.", "Staff with permission can post a notice for staff, parents or students."] }],
  [/^\/messages\/whatsapp/, {
    title: "WhatsApp parents",
    steps: [
      "Choose a class (and stream), or “Parents of learners absent today”, then Show.",
      "Write the message once — {parent}, {first}, {student}, {class} are filled in for each parent (see the Preview).",
      "Press WhatsApp beside a parent: WhatsApp opens with the message typed — press Send there, come back, do the next. Sent ones turn green.",
      "Free: it uses the school's own WhatsApp (on the phone, or WhatsApp Web on a computer). Copy all numbers helps make a WhatsApp group or broadcast list.",
    ],
  }],
  [/^\/messages/, { title: "SMS / Email / WhatsApp", steps: ["Choose who receives it (a class, all parents…), type the message and send.", "Until the SMS provider keys are set, messages are only logged as NOT CONFIGURED."] }],
  [/^\/change-password/, { title: "Change your password", steps: ["Type your current password, then the new one twice (at least 8 characters with letters and numbers).", "Never share your password — everything you do is recorded under your name."] }],
];

export const GENERAL_HELP: HelpTopic = {
  title: "Getting around",
  steps: [
    "The menu on the left (☰ on a phone) lists only what you are allowed to use.",
    "The search box at the top finds any student quickly.",
    "You are signed out automatically after a few minutes without activity, and when you close the browser — just sign in again.",
    "The key icon changes your password; the door icon signs you out.",
  ],
};

export function helpFor(pathname: string): HelpTopic | null {
  return HELP.find(([re]) => re.test(pathname))?.[1] ?? null;
}
