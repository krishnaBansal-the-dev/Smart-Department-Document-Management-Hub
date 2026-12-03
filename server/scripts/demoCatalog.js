export const demoAccounts = [
  { login: "admin", name: "Demo Admin", role: "Admin" },
  { login: "viewer", name: "Demo Viewer", role: "Viewer" },
  { login: "nidra.vaidya", name: "Nidra Vaidya", role: "Faculty" },
  { login: "krish.subramanian", name: "Krish Subramanian", role: "Faculty" },
  { login: "leena.rao", name: "Leena Rao", role: "Staff" },
  {
    login: "mekhala.samra",
    name: "Mekhala Samra",
    role: "Student",
    rollNo: "SYN-BT-001",
    legacyLogin: "student",
  },
  {
    login: "qadim.karan",
    name: "Qadim Karan",
    role: "Student",
    rollNo: "SYN-BT-002",
    legacyLogin: "student2",
  },
];

const groups = [
  {
    group: "01",
    number: "001",
    faculty: "nidra.vaidya",
    student: "mekhala.samra",
    amounts: { "09": "INR 60,000", 10: "INR 175,000", 13: "INR 12,500" },
  },
  {
    group: "02",
    number: "002",
    faculty: "krish.subramanian",
    student: "qadim.karan",
    amounts: { 13: "INR 15,000" },
  },
];

const scanTypes = [
  ["01", "research-paper", "Research paper", "faculty"],
  ["02", "research-paper", "Conference publication", "faculty"],
  ["03", "patent", "Patent disclosure", "faculty"],
  ["04", "grant", "Research project proposal", "faculty"],
  ["05", "grant", "Grant utilization statement", "staff"],
  ["06", "faculty-evaluation", "Faculty evaluation", "admin"],
  ["07", "event", "Department seminar", "faculty"],
  ["08", "other-student", "MBA semester and work experience record", "staff"],
  ["09", "budget", "Recurring departmental budget allocation", "staff"],
  ["10", "grant", "Capital grant sanction", "staff"],
  ["11", "circular", "Official departmental correspondence", "staff"],
  ["12", "internship", "Internship completion", "staff"],
  ["13", "scholarship", "Scholarship award", "staff"],
  ["14", "project", "B.Tech final project", "faculty"],
  ["15", "ufm", "Examination disciplinary case", "admin"],
];

export const demoCatalog = [
  ...groups.flatMap(({ group, number, faculty, student, amounts }) =>
    scanTypes.map(([suffix, category, title, uploaderRole]) => {
      const id = `DOC-${group}-${suffix}`;
      const owner = ["internship", "scholarship", "project"].includes(category)
        ? student
        : undefined;
      const rollNos = {
        "other-student": `SYN-MBA-${number}`,
        ufm: `SYN-CASE-STU-${number}`,
      };
      return {
        id,
        category,
        title,
        owner,
        rollNo: owner ? `SYN-BT-${number}` : rollNos[category],
        amount: amounts[suffix],
        scan: `${id}.pdf`,
        uploader: { faculty, staff: "leena.rao", admin: "admin" }[uploaderRole],
        ...(category === "patent" ? { patentNo: `SYN-PAT-${number}` } : {}),
      };
    }),
  ),
  {
    id: "DEMO-MIN-001",
    category: "minutes",
    title: "Department meeting minutes",
    uploader: "leena.rao",
    lines: [
      "Recorded by: Leena Rao, Department Staff.",
      "Agenda: Review lab bookings and workshop dates.",
      "Decision: Confirm the lab booking before the workshop.",
    ],
  },
  {
    id: "DEMO-ACC-001",
    category: "accreditation",
    title: "Accreditation evidence checklist",
    uploader: "leena.rao",
    lines: [
      "Prepared by: Leena Rao, Department Staff.",
      "Scope: Department self-study and evidence inventory.",
      "Action: Check course files and laboratory records.",
    ],
  },
];
