/** One-page printable guides per role (Help → Printable guides; PDF at /api/pdf/guide?role=…). */
export type Guide = { key: string; title: string; who: string; sections: { heading: string; steps: string[] }[]; remember: string[] };

const SIGN_IN = {
  heading: "Signing in",
  steps: [
    "Open the school system link on your phone or computer (you can “Install” / “Add to Home screen” to use it like an app).",
    "Type the username and password the office gave you. The first time, choose your own new password.",
    "You are signed out automatically after a few minutes without activity and when you close the browser — just sign in again.",
  ],
};

export const GUIDES: Guide[] = [
  {
    key: "teacher", title: "Subject teacher", who: "Every teacher",
    sections: [
      SIGN_IN,
      { heading: "Enter marks", steps: [
        "Tap Enter marks (Dashboard) or Enter Scores (menu).",
        "Choose Exam scores (or Activity scores for S1–S4 chapters, out of 3).",
        "Pick your class, subject and term. Type each learner's mark; ABS if they missed it.",
        "Press Save. Amber boxes are not saved yet; your typing is kept even if the internet goes off.",
      ] },
      { heading: "Check your progress", steps: [
        "Dashboard → My mark sheets shows how many marks are in for each class and subject.",
        "A class or subject you teach is missing? Ask the DOS to allocate it to you.",
      ] },
    ],
    remember: ["You only see your allocated classes and subjects.", "Saved marks go straight onto the report card — check before saving.", "Never share your password."],
  },
  {
    key: "class-teacher", title: "Class teacher", who: "Teachers in charge of a stream",
    sections: [
      { heading: "Every morning: the register", steps: [
        "Dashboard → Take register (it opens on your class and today's date).",
        "Everyone starts as P. Tap A for absent, L late, E excused (sick bay, permission); add a remark if useful.",
        "Press Save register. You can correct it the same day.",
      ] },
      { heading: "Start of term", steps: [
        "Students → Manage → Confirm students: tick the learners who have reported.",
        "Check your class list (Students → filter your stream) and tell the office about wrong details.",
      ] },
      { heading: "End of term: comments", steps: [
        "Dashboard → My class → My comments (or Examinations → the exam → Comments).",
        "Type a comment for each learner, or fill empty ones from the comment bank and adjust them. Save.",
      ] },
    ],
    remember: ["Learners absent 3 days in a row are flagged to the office — follow up with the parent.", "Your register, marks and comments all appear on the report card."],
  },
  {
    key: "dos", title: "Director of Studies", who: "DOS and academic office",
    sections: [
      { heading: "Before term", steps: [
        "Classes & Subjects → Allocation grid: who teaches which subject in which stream (teachers only see what you allocate).",
        "Classes & Subjects → Subjects by class: compulsory and optional subjects for S1–S4.",
        "Examinations → New examination (term, type, classes). Exam sets: which exams count on the report card.",
      ] },
      { heading: "During the exam period", steps: [
        "Examinations → the exam → Readiness: marks, activity scores and comments still missing, with the teacher's name.",
        "“who?” lists the exact learners missing a score — print it for the teachers.",
        "Enter Scores → choose the teacher first to enter marks on someone's behalf.",
      ] },
      { heading: "Results and report cards", steps: [
        "The exam → Results and Analysis (best learners, subjects, streams, teachers).",
        "Report Cards: Year → Term → Report → Class → Stream → Generate. Score sheet PDF/Excel is beside it.",
        "Send to parents (beside Generate): email every parent their child's card, or send it by WhatsApp with a private link.",
        "UNEB Candidates: Registration check before registering on the UNEB portal; when results come out, Results then Analysis.",
      ] },
    ],
    remember: ["Check Readiness before printing — missing marks print as they are.", "Every card has a QR code that proves it is genuine."],
  },
  {
    key: "office", title: "Office / Registrar", who: "Admissions and records",
    sections: [
      { heading: "New students", steps: [
        "Students → Add students → Register student (one) or Quick registration (a whole class in a grid; paste from Excel).",
        "Leave the admission number blank — it is given automatically. Always add a parent's phone (07…).",
        "Students → Manage → Photos: add photos (Upload many: name each file with the admission number).",
        "Online applications (Students → Add students): call each new applicant, invite for interview, then Admit — the student is created with the photo.",
        "Advertise: Online applications → Poster for WhatsApp (share the picture) or Poster to print (A4) — the QR code opens the form.",
      ] },
      { heading: "ID cards", steps: [
        "Students → Manage → ID card check: who still needs a card (never printed, lost, expired) — Print prints just those.",
        "Students → filter the class → Print list → Student ID cards → Open PDF. Print at actual size (100%).",
        "Lost or damaged: the student's profile → ID card → Lost / damaged → Print replacement.",
        "Staff ID cards: Staff → ID cards.",
      ] },
      { heading: "Records", steps: [
        "Students → Reports → Data check: missing parents, photos, LIN, wrong phone numbers — with one-click fixes.",
        "A student leaves: profile → Leaving & clearance (letters and certificates).",
        "Delete by mistake? Students → Deleted → Restore.",
      ] },
    ],
    remember: ["Search finds students by name, admission number or a parent's phone.", "Settings → Backup: download a backup every week."],
  },
  {
    key: "bursar", title: "Bursar", who: "Finance office",
    sections: [
      { heading: "Receive a payment", steps: [
        "School Fees → Find student (name or admission number).",
        "Receive payment: amount, method (cash, bank, mobile money), reference, date.",
        "Record payment & issue receipt — the receipt opens to print.",
      ] },
      { heading: "Start of term", steps: [
        "School Fees → Fee structures for the term, then Issue term invoices for each class.",
        "Outstanding balances lists who owes; Send fee reminders texts parents (once SMS is set up).",
      ] },
      { heading: "Corrections", steps: [
        "Payments are never deleted. Use Reverse (with a reason) or Adjustment / scholarship.",
      ] },
    ],
    remember: ["Every payment, reversal and adjustment is recorded with your name and time.", "Count cash against “Collected today” before closing."],
  },
  {
    key: "head", title: "Headteacher", who: "Headteacher and deputies",
    sections: [
      { heading: "Every day", steps: [
        "Dashboard → Today's register: streams that have not taken the register, absent learners.",
        "Examinations this term: how far marks and comments are.",
      ] },
      { heading: "End of term", steps: [
        "Examinations → the exam → Comments: headteacher's comments (fill from the bank, then adjust).",
        "Results and Analysis: best and weakest subjects, streams and teachers.",
        "Report Cards → Generate. Your saved signature prints on every card.",
      ] },
      { heading: "School settings", steps: [
        "Settings → School profile: contacts, crest, your signature, theme colour.",
        "Settings → Years & terms: term closing and next-term dates printed on report cards.",
      ] },
    ],
    remember: ["The audit log (Settings) records who changed what and when.", "Report cards and ID cards carry QR codes that prove they are genuine."],
  },
];

const ROLE_GUIDES: Record<string, string[]> = {
  TEACHER: ["teacher"], CLASS_TEACHER: ["class-teacher"], DOS: ["dos"], REGISTRAR: ["office"], BURSAR: ["bursar"],
  HEADTEACHER: ["head"], DEPUTY: ["head"],
};

/** Guides for a person's roles, in the order of GUIDES; administrators get all of them. */
export function guidesForRoles(roles: string[]): Guide[] {
  if (roles.includes("ADMIN")) return GUIDES;
  const keys = new Set(roles.flatMap((r) => ROLE_GUIDES[r] ?? []));
  return GUIDES.filter((g) => keys.has(g.key));
}

export function guideByKey(key: string) {
  return GUIDES.find((g) => g.key === key) ?? null;
}
