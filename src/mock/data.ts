import type {
  AssumptionItem,
  Brand,
  BrandProcessRule,
  CoverageOverride,
  Employee,
  EmployeeAssignment,
  GlobalSchedulingRule,
  LeaveRecord,
  OperatingCalendar,
  OrgSettings,
  Pod,
  Process,
  PublicHoliday,
  RosterConflict,
  RosterEntry,
  RosterEntryAllocation,
  RosterRunStatus,
} from "./types";

export const MOCK_ACTIVE_MONTH = "2026-06";
export const MOCK_ROSTER_STATUS: Record<string, RosterRunStatus> = {
  "2026-05": "PUBLISHED",
  "2026-06": "DRAFT",
  "2026-07": "DRAFT",
};

export const MOCK_PODS: Pod[] = [
  {
    id: "pod-alpha",
    name: "Pod Alpha",
    leadEmployeeId: "emp-01",
    description: "Beauty, personal care & wellness D2C accounts",
  },
  {
    id: "pod-beta",
    name: "Pod Beta",
    leadEmployeeId: "emp-08",
    description: "Specialty food, beverage & nutrition brands",
  },
  {
    id: "pod-gamma",
    name: "Pod Gamma",
    leadEmployeeId: "emp-15",
    description: "Apparel, footwear & home lifestyle brands",
  },
  {
    id: "pod-delta",
    name: "Pod Delta",
    leadEmployeeId: "emp-22",
    description: "High-volume multi-process & retention accounts",
  },
  {
    id: "pod-epsilon",
    name: "Pod Epsilon",
    leadEmployeeId: "emp-27",
    description: "Consumer electronics, pet care & specialty gear",
  },
];

export const MOCK_PROCESSES: Process[] = [
  {
    id: "proc-cs",
    code: "CS",
    name: "Customer Support",
    description: "Omnichannel ticket, chat, and voice resolution",
  },
  {
    id: "proc-acc",
    code: "ACC",
    name: "Abandoned Cart Conversions",
    description: "Outbound WhatsApp & call recovery for checkout drop-offs",
  },
  {
    id: "proc-ndr",
    code: "NDR",
    name: "Non-Delivery Report",
    description: "Courier exception follow-up and re-attempt coordination",
  },
  {
    id: "proc-ret",
    code: "RET",
    name: "Retention",
    description: "Repeat order nudges, subscription saves, and winbacks",
  },
  {
    id: "proc-cat",
    code: "CAT",
    name: "Catalog & Order Ops",
    description: "Refund reconciliations, COD verification, and SKU sync",
  },
];

export const MOCK_CALENDARS: OperatingCalendar[] = [
  {
    id: "cal-365",
    name: "365 Days (Incl. Public Holidays)",
    workingWeekdays: [0, 1, 2, 3, 4, 5, 6],
    excludePublicHolidays: false,
    description: "Operates every day of the year including Sundays and public holidays",
  },
  {
    id: "cal-daily-ex-ph",
    name: "Daily excl. Public Holidays",
    workingWeekdays: [0, 1, 2, 3, 4, 5, 6],
    excludePublicHolidays: true,
    description: "Operates 7 days a week except configured public holidays",
  },
  {
    id: "cal-mon-sat-ex-ph",
    name: "Mon–Sat excl. Public Holidays",
    workingWeekdays: [1, 2, 3, 4, 5, 6],
    excludePublicHolidays: true,
    description: "Sundays and public holidays off",
  },
  {
    id: "cal-mon-fri-ex-ph",
    name: "Mon–Fri excl. Public Holidays",
    workingWeekdays: [1, 2, 3, 4, 5],
    excludePublicHolidays: true,
    description: "Weekdays only, excluding public holidays",
  },
];

export const MOCK_EMPLOYEES: Employee[] = [
  // Pod Alpha (7)
  { id: "emp-01", name: "Aarav Deshmukh", email: "aarav.d@datastraw.ops", podId: "pod-alpha", isPodLead: true, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-02", name: "Ananya Sharma", email: "ananya.s@datastraw.ops", podId: "pod-alpha", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-03", name: "Divya Pillai", email: "divya.p@datastraw.ops", podId: "pod-alpha", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [6], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-04", name: "Pooja Bansal", email: "pooja.b@datastraw.ops", podId: "pod-alpha", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-05", name: "Kunal Mehta", email: "kunal.m@datastraw.ops", podId: "pod-alpha", isPodLead: false, active: true, weeklyOffDays: [3], preferredOffDays: [3], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-06", name: "Ritu Saxena", email: "ritu.s@datastraw.ops", podId: "pod-alpha", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-07", name: "Tanvi Gokhale", email: "tanvi.g@datastraw.ops", podId: "pod-alpha", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },

  // Pod Beta (6)
  { id: "emp-08", name: "Priya Nair", email: "priya.n@datastraw.ops", podId: "pod-beta", isPodLead: true, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-09", name: "Karthik Rao", email: "karthik.r@datastraw.ops", podId: "pod-beta", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-10", name: "Nikhil Chawla", email: "nikhil.c@datastraw.ops", podId: "pod-beta", isPodLead: false, active: true, weeklyOffDays: [2], preferredOffDays: [2], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-11", name: "Shruti Tiwari", email: "shruti.t@datastraw.ops", podId: "pod-beta", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-12", name: "Manish Yadav", email: "manish.y@datastraw.ops", podId: "pod-beta", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-13", name: "Aditi Kulkarni", email: "aditi.k@datastraw.ops", podId: "pod-beta", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },

  // Pod Gamma (7)
  { id: "emp-14", name: "Meera Joshi", email: "meera.j@datastraw.ops", podId: "pod-gamma", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-15", name: "Rohan Kulkarni", email: "rohan.k@datastraw.ops", podId: "pod-gamma", isPodLead: true, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-16", name: "Tarun Malhotra", email: "tarun.m@datastraw.ops", podId: "pod-gamma", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-17", name: "Ishita Bose", email: "ishita.b@datastraw.ops", podId: "pod-gamma", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [6], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-18", name: "Harsh Vardhan", email: "harsh.v@datastraw.ops", podId: "pod-gamma", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-19", name: "Kavita Krishnan", email: "kavita.k@datastraw.ops", podId: "pod-gamma", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-20", name: "Pranav Bhatia", email: "pranav.b@datastraw.ops", podId: "pod-gamma", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },

  // Pod Delta (6)
  { id: "emp-21", name: "Siddharth Verma", email: "siddharth.v@datastraw.ops", podId: "pod-delta", isPodLead: false, active: true, weeklyOffDays: [1], preferredOffDays: [1], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-22", name: "Sneha Menon", email: "sneha.m@datastraw.ops", podId: "pod-delta", isPodLead: true, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-23", name: "Neha Kapoor", email: "neha.k@datastraw.ops", podId: "pod-delta", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-24", name: "Arjun Shetty", email: "arjun.s@datastraw.ops", podId: "pod-delta", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-25", name: "Gaurav Mishra", email: "gaurav.m@datastraw.ops", podId: "pod-delta", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-26", name: "Swati Hegde", email: "swati.h@datastraw.ops", podId: "pod-delta", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },

  // Pod Epsilon (6) -> total 32 employees
  { id: "emp-27", name: "Vikram Iyer", email: "vikram.i@datastraw.ops", podId: "pod-epsilon", isPodLead: true, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-28", name: "Deepak Chauhan", email: "deepak.c@datastraw.ops", podId: "pod-epsilon", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-29", name: "Nandini Das", email: "nandini.d@datastraw.ops", podId: "pod-epsilon", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-30", name: "Rajeshwari Venkat", email: "rajeshwari.v@datastraw.ops", podId: "pod-epsilon", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-31", name: "Saurabh Jain", email: "saurabh.j@datastraw.ops", podId: "pod-epsilon", isPodLead: false, active: true, weeklyOffDays: [4], preferredOffDays: [4], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-32", name: "Pallavi Deshpande", email: "pallavi.d@datastraw.ops", podId: "pod-epsilon", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
];

// 25 Brands: 20 SINGLE_OWNER (80%) + 5 MULTI_OWNER (20%)
export const MOCK_BRANDS: Brand[] = [
  // Single-owner (20)
  { id: "br-01", name: "Kaveri Botanics", podId: "pod-alpha", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-02", name: "Sutra Skin", podId: "pod-alpha", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-03", name: "Aaranya Organics", podId: "pod-alpha", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-04", name: "Champa Candles", podId: "pod-alpha", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-05", name: "Nizam Coffee", podId: "pod-beta", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-06", name: "Deccan Roasters", podId: "pod-beta", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-07", name: "Prana Nutrition", podId: "pod-beta", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-08", name: "Saffron Pantry", podId: "pod-beta", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-09", name: "Malabar Spices", podId: "pod-beta", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-10", name: "VedaLoom", podId: "pod-gamma", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-11", name: "Zari Home", podId: "pod-gamma", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-12", name: "Mitti Pottery", podId: "pod-gamma", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-13", name: "Tala Footwear", podId: "pod-gamma", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-14", name: "Kora Apparel", podId: "pod-gamma", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-15", name: "Neelam Jewels", podId: "pod-delta", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-16", name: "Ananda Sleep", podId: "pod-delta", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-17", name: "Banyan Pet Care", podId: "pod-epsilon", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-18", name: "Raga Audio", podId: "pod-epsilon", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-19", name: "Indus Cycles", podId: "pod-epsilon", active: true, ownerModel: "SINGLE_OWNER" },
  { id: "br-20", name: "Udaan Gear", podId: "pod-epsilon", active: true, ownerModel: "SINGLE_OWNER" },

  // Multi-owner (5)
  { id: "br-21", name: "Aura Naturals", podId: "pod-alpha", active: true, ownerModel: "MULTI_OWNER" },
  { id: "br-22", name: "NourishBox", podId: "pod-beta", active: true, ownerModel: "MULTI_OWNER" },
  { id: "br-23", name: "LoomCraft Studio", podId: "pod-gamma", active: true, ownerModel: "MULTI_OWNER" },
  { id: "br-24", name: "Solace Bedding", podId: "pod-gamma", active: true, ownerModel: "MULTI_OWNER" },
  { id: "br-25", name: "Verve Athletics", podId: "pod-delta", active: true, ownerModel: "MULTI_OWNER" },
];

export const MOCK_BRAND_PROCESS_RULES: BrandProcessRule[] = [
  // Kaveri Botanics (365-day single-owner brand)
  { id: "bpr-01", brandId: "br-01", processId: "proc-cs", calendarId: "cal-365", minHeadcount: 1, isActive: true },
  { id: "bpr-02", brandId: "br-01", processId: "proc-acc", calendarId: "cal-365", minHeadcount: 1, isActive: true },

  // Sutra Skin (single-owner, Mon-Sat)
  { id: "bpr-03", brandId: "br-02", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-04", brandId: "br-02", processId: "proc-ret", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },

  // Aaranya Organics & Champa Candles
  { id: "bpr-05", brandId: "br-03", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-06", brandId: "br-04", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },

  // Nizam Coffee & Deccan Roasters (multi-brand single owner Karthik Rao)
  { id: "bpr-07", brandId: "br-05", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-08", brandId: "br-06", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-09", brandId: "br-06", processId: "proc-ndr", calendarId: "cal-mon-fri-ex-ph", minHeadcount: 1, isActive: true },

  // Remaining single-owner brands
  { id: "bpr-10", brandId: "br-07", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-11", brandId: "br-08", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-12", brandId: "br-09", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-13", brandId: "br-10", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-14", brandId: "br-11", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-15", brandId: "br-12", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-16", brandId: "br-13", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-17", brandId: "br-14", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-18", brandId: "br-15", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-19", brandId: "br-16", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-20", brandId: "br-17", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-21", brandId: "br-18", processId: "proc-cs", calendarId: "cal-daily-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-22", brandId: "br-19", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-23", brandId: "br-20", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },

  // Multi-owner: Aura Naturals (shared CS min 2, NDR min 1)
  { id: "bpr-24", brandId: "br-21", processId: "proc-cs", calendarId: "cal-daily-ex-ph", minHeadcount: 2, isActive: true },
  { id: "bpr-25", brandId: "br-21", processId: "proc-ndr", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },

  // Multi-owner: NourishBox (shared CS min 2, ACC min 1, NDR min 1)
  { id: "bpr-26", brandId: "br-22", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 2, isActive: true },
  { id: "bpr-27", brandId: "br-22", processId: "proc-acc", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-28", brandId: "br-22", processId: "proc-ndr", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },

  // Multi-owner: LoomCraft Studio
  { id: "bpr-29", brandId: "br-23", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-30", brandId: "br-23", processId: "proc-ret", calendarId: "cal-mon-fri-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-31", brandId: "br-23", processId: "proc-ndr", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },

  // Multi-owner: Solace Bedding
  { id: "bpr-32", brandId: "br-24", processId: "proc-cs", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-33", brandId: "br-24", processId: "proc-acc", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },

  // Multi-owner: Verve Athletics (3 employees on different processes; CS 365-day, NDR Mon-Sat)
  { id: "bpr-34", brandId: "br-25", processId: "proc-cs", calendarId: "cal-365", minHeadcount: 1, isActive: true },
  { id: "bpr-35", brandId: "br-25", processId: "proc-acc", calendarId: "cal-daily-ex-ph", minHeadcount: 1, isActive: true },
  { id: "bpr-36", brandId: "br-25", processId: "proc-ndr", calendarId: "cal-mon-sat-ex-ph", minHeadcount: 1, isActive: true },
];

export const MOCK_COVERAGE_OVERRIDES: CoverageOverride[] = [
  {
    id: "ovr-01",
    brandProcessRuleId: "bpr-24", // Aura Naturals CS
    overrideType: "WEEKDAY",
    weekday: 1, // Monday post-weekend backlog
    minHeadcount: 3,
    note: "Monday ticket backlog requires 3 CS specialists",
  },
  {
    id: "ovr-02",
    brandProcessRuleId: "bpr-34", // Verve Athletics CS
    overrideType: "SPECIFIC_DATE",
    specificDate: "2026-06-20",
    minHeadcount: 2,
    note: "End-of-season sale launch day",
  },
  {
    id: "ovr-03",
    brandProcessRuleId: "bpr-26", // NourishBox CS
    overrideType: "WEEKDAY",
    weekday: 6, // Saturday
    minHeadcount: 2,
    note: "Weekend subscription renewal peak",
  },
];

export const MOCK_ASSIGNMENTS: EmployeeAssignment[] = [
  // Kaveri Botanics (365-day single-owner: Ananya Sharma)
  { id: "asg-01", employeeId: "emp-02", brandId: "br-01", processId: "proc-cs", isPrimary: true },
  { id: "asg-02", employeeId: "emp-02", brandId: "br-01", processId: "proc-acc", isPrimary: true },

  // Sutra Skin & Prana Nutrition (multi-brand: Divya Pillai)
  { id: "asg-03", employeeId: "emp-03", brandId: "br-02", processId: "proc-cs", isPrimary: true },
  { id: "asg-04", employeeId: "emp-03", brandId: "br-02", processId: "proc-ret", isPrimary: true },
  { id: "asg-05", employeeId: "emp-03", brandId: "br-07", processId: "proc-cs", isPrimary: true },

  // Aaranya Organics (Tanvi Gokhale)
  { id: "asg-06", employeeId: "emp-07", brandId: "br-03", processId: "proc-cs", isPrimary: true },

  // Champa Candles & Mitti Pottery (multi-brand: Meera Joshi)
  { id: "asg-07", employeeId: "emp-14", brandId: "br-04", processId: "proc-cs", isPrimary: true },
  { id: "asg-08", employeeId: "emp-14", brandId: "br-12", processId: "proc-cs", isPrimary: true },

  // Aura Naturals (multi-owner: Pooja Bansal + Kunal Mehta share CS; Ritu Saxena NDR)
  { id: "asg-09", employeeId: "emp-04", brandId: "br-21", processId: "proc-cs", isPrimary: true },
  { id: "asg-10", employeeId: "emp-05", brandId: "br-21", processId: "proc-cs", isPrimary: true },
  { id: "asg-11", employeeId: "emp-06", brandId: "br-21", processId: "proc-ndr", isPrimary: true },

  // Nizam Coffee & Deccan Roasters (multi-brand: Karthik Rao)
  { id: "asg-12", employeeId: "emp-09", brandId: "br-05", processId: "proc-cs", isPrimary: true },
  { id: "asg-13", employeeId: "emp-09", brandId: "br-06", processId: "proc-cs", isPrimary: true },
  { id: "asg-14", employeeId: "emp-09", brandId: "br-06", processId: "proc-ndr", isPrimary: true },

  // Saffron Pantry & Malabar Spices (Aditi Kulkarni, Priya Nair backup)
  { id: "asg-15", employeeId: "emp-13", brandId: "br-08", processId: "proc-cs", isPrimary: true },
  { id: "asg-16", employeeId: "emp-08", brandId: "br-09", processId: "proc-cs", isPrimary: true },

  // NourishBox (Nikhil Chawla CS, Shruti Tiwari CS+ACC, Manish Yadav NDR)
  { id: "asg-17", employeeId: "emp-10", brandId: "br-22", processId: "proc-cs", isPrimary: true },
  { id: "asg-18", employeeId: "emp-11", brandId: "br-22", processId: "proc-cs", isPrimary: true },
  { id: "asg-19", employeeId: "emp-11", brandId: "br-22", processId: "proc-acc", isPrimary: true },
  { id: "asg-20", employeeId: "emp-12", brandId: "br-22", processId: "proc-ndr", isPrimary: true },

  // VedaLoom, Zari Home, Tala Footwear, Kora Apparel
  { id: "asg-21", employeeId: "emp-15", brandId: "br-10", processId: "proc-cs", isPrimary: true },
  { id: "asg-22", employeeId: "emp-20", brandId: "br-11", processId: "proc-cs", isPrimary: true },
  { id: "asg-23", employeeId: "emp-20", brandId: "br-13", processId: "proc-cs", isPrimary: true },
  { id: "asg-24", employeeId: "emp-18", brandId: "br-14", processId: "proc-cs", isPrimary: true },

  // LoomCraft Studio (Tarun Malhotra CS+RET, Ishita Bose NDR)
  { id: "asg-25", employeeId: "emp-16", brandId: "br-23", processId: "proc-cs", isPrimary: true },
  { id: "asg-26", employeeId: "emp-16", brandId: "br-23", processId: "proc-ret", isPrimary: true },
  { id: "asg-27", employeeId: "emp-17", brandId: "br-23", processId: "proc-ndr", isPrimary: true },

  // Solace Bedding (Harsh Vardhan CS, Kavita Krishnan ACC)
  { id: "asg-28", employeeId: "emp-18", brandId: "br-24", processId: "proc-cs", isPrimary: true },
  { id: "asg-29", employeeId: "emp-19", brandId: "br-24", processId: "proc-acc", isPrimary: true },

  // Neelam Jewels, Ananda Sleep
  { id: "asg-30", employeeId: "emp-25", brandId: "br-15", processId: "proc-cs", isPrimary: true },
  { id: "asg-31", employeeId: "emp-26", brandId: "br-16", processId: "proc-cs", isPrimary: true },

  // Verve Athletics (3 employees on different processes)
  { id: "asg-32", employeeId: "emp-21", brandId: "br-25", processId: "proc-cs", isPrimary: true },
  { id: "asg-33", employeeId: "emp-23", brandId: "br-25", processId: "proc-acc", isPrimary: true },
  { id: "asg-34", employeeId: "emp-24", brandId: "br-25", processId: "proc-ndr", isPrimary: true },

  // Pod Epsilon brands (Banyan Pet Care, Raga Audio, Indus Cycles, Udaan Gear)
  { id: "asg-35", employeeId: "emp-28", brandId: "br-17", processId: "proc-cs", isPrimary: true },
  { id: "asg-36", employeeId: "emp-29", brandId: "br-18", processId: "proc-cs", isPrimary: true },
  { id: "asg-37", employeeId: "emp-30", brandId: "br-19", processId: "proc-cs", isPrimary: true },
  { id: "asg-38", employeeId: "emp-31", brandId: "br-20", processId: "proc-cs", isPrimary: true },
  // Cross-trained Pod Lead / Floater backups
  { id: "asg-39", employeeId: "emp-01", brandId: "br-01", processId: "proc-cs", isPrimary: false },
  { id: "asg-40", employeeId: "emp-22", brandId: "br-25", processId: "proc-cs", isPrimary: false },
  { id: "asg-41", employeeId: "emp-32", brandId: "br-18", processId: "proc-cs", isPrimary: false },
];

export const MOCK_PUBLIC_HOLIDAYS: PublicHoliday[] = [
  { id: "ph-01", date: "2026-06-15", name: "Mid-Year Regional Bank Holiday", isActive: true },
  { id: "ph-02", date: "2026-06-26", name: "Muharram (Observance)", isActive: true },
];

export const MOCK_LEAVES: LeaveRecord[] = [
  {
    id: "lv-01",
    employeeId: "emp-02", // Ananya Sharma (Kaveri Botanics single-owner)
    type: "PLANNED_LEAVE",
    startDate: "2026-06-10",
    endDate: "2026-06-11",
    status: "APPROVED",
    reason: "Family function in Pune",
  },
  {
    id: "lv-02",
    employeeId: "emp-09", // Karthik Rao (Nizam Coffee + Deccan Roasters)
    type: "PLANNED_LEAVE",
    startDate: "2026-06-18",
    endDate: "2026-06-18",
    status: "APPROVED",
    reason: "Personal appointment",
  },
  {
    id: "lv-03",
    employeeId: "emp-04", // Pooja Bansal (Aura Naturals CS)
    type: "PLANNED_LEAVE",
    startDate: "2026-06-08",
    endDate: "2026-06-08",
    status: "APPROVED",
    reason: "Medical checkup",
  },
  {
    id: "lv-04",
    employeeId: "emp-21", // Siddharth Verma (Verve Athletics CS)
    type: "COMP_OFF",
    startDate: "2026-06-17",
    endDate: "2026-06-17",
    status: "APPROVED",
    reason: "Comp-off for working regional holiday on 2026-06-15",
  },
  {
    id: "lv-05",
    employeeId: "emp-12", // Manish Yadav (NourishBox NDR)
    type: "PLANNED_LEAVE",
    startDate: "2026-06-12",
    endDate: "2026-06-12",
    status: "APPROVED",
    reason: "Planned day off",
  },
  {
    id: "lv-06",
    employeeId: "emp-06", // Ritu Saxena (Aura Naturals NDR)
    type: "PLANNED_LEAVE",
    startDate: "2026-06-22",
    endDate: "2026-06-23",
    status: "PENDING",
    reason: "Outstation travel (pending Pod Lead sign-off)",
  },
];

export const MOCK_CONFLICTS: RosterConflict[] = [
  {
    id: "cnf-01",
    month: "2026-06",
    severity: "HARD",
    ruleCode: "COVERAGE_GAP_ZERO",
    date: "2026-06-07",
    brandId: "br-01",
    processId: "proc-cs",
    affectedEmployeeIds: ["emp-02"],
    shortExplanation: "Zero coverage on Sunday (365-day brand); primary owner on weekly off",
    fullExplanation:
      "Kaveri Botanics CS operates on a 365-day calendar requiring at least 1 specialist on Sunday, 2026-06-07. Dedicated owner Ananya Sharma has Sunday configured as her weekly off under Strict mode.",
    rippleBrands: ["Kaveri Botanics (CS, ACC)"],
    suggestedResolutions: [
      {
        employeeId: "emp-01",
        name: "Aarav Deshmukh",
        podName: "Pod Alpha",
        fitReason: "Pod Lead with CS cross-training on Kaveri Botanics",
        currentLoad: 0,
        maxLoad: 3,
      },
      {
        employeeId: "emp-05",
        name: "Kunal Mehta",
        podName: "Pod Alpha",
        fitReason: "Wednesday weekly off; working Sunday with 1/3 daily load",
        currentLoad: 1,
        maxLoad: 3,
      },
    ],
    status: "UNRESOLVED",
  },
  {
    id: "cnf-02",
    month: "2026-06",
    severity: "HARD",
    ruleCode: "COVERAGE_GAP_ZERO",
    date: "2026-06-10",
    brandId: "br-01",
    processId: "proc-cs",
    affectedEmployeeIds: ["emp-02"],
    shortExplanation: "Single-owner Ananya Sharma on approved leave; 0/1 CS & ACC coverage",
    fullExplanation:
      "Ananya Sharma has an approved Planned Leave from 2026-06-10 to 2026-06-11. Because Kaveri Botanics is a single-owner brand running CS and ACC 365 days/year, both processes drop to 0/1 coverage.",
    rippleBrands: ["Kaveri Botanics (CS)", "Kaveri Botanics (ACC)"],
    suggestedResolutions: [
      {
        employeeId: "emp-01",
        name: "Aarav Deshmukh",
        podName: "Pod Alpha",
        fitReason: "Backup CS eligibility on Kaveri Botanics; load 1/3",
        currentLoad: 1,
        maxLoad: 3,
      },
      {
        employeeId: "emp-07",
        name: "Tanvi Gokhale",
        podName: "Pod Alpha",
        fitReason: "Same pod CS specialist; currently 1/3 daily brand load",
        currentLoad: 1,
        maxLoad: 3,
      },
    ],
    status: "UNRESOLVED",
  },
  {
    id: "cnf-03",
    month: "2026-06",
    severity: "HARD",
    ruleCode: "MULTI_BRAND_RIPPLE_GAP",
    date: "2026-06-18",
    brandId: "br-05",
    processId: "proc-cs",
    affectedEmployeeIds: ["emp-09"],
    shortExplanation: "Karthik Rao leave creates gaps across Nizam Coffee & Deccan Roasters",
    fullExplanation:
      "Karthik Rao's approved leave on 2026-06-18 affects 2 brands and 3 processes simultaneously: Nizam Coffee (CS 0/1), Deccan Roasters (CS 0/1), and Deccan Roasters (NDR 0/1).",
    rippleBrands: ["Nizam Coffee (CS)", "Deccan Roasters (CS)", "Deccan Roasters (NDR)"],
    suggestedResolutions: [
      {
        employeeId: "emp-08",
        name: "Priya Nair",
        podName: "Pod Beta",
        fitReason: "Pod Beta Lead; currently handling 1/3 daily workload",
        currentLoad: 1,
        maxLoad: 3,
      },
      {
        employeeId: "emp-13",
        name: "Aditi Kulkarni",
        podName: "Pod Beta",
        fitReason: "Same pod CS owner; currently 1/3 daily workload",
        currentLoad: 1,
        maxLoad: 3,
      },
    ],
    status: "UNRESOLVED",
  },
  {
    id: "cnf-04",
    month: "2026-06",
    severity: "HARD",
    ruleCode: "COVERAGE_UNDER_MINIMUM",
    date: "2026-06-08",
    brandId: "br-21",
    processId: "proc-cs",
    affectedEmployeeIds: ["emp-04", "emp-05"],
    shortExplanation: "Aura Naturals CS at 1/3 (Monday override requires 3; Pooja on leave)",
    fullExplanation:
      "Monday backlog override sets minimum CS headcount for Aura Naturals to 3. Pooja Bansal is on approved leave, leaving only Kunal Mehta assigned (1/3).",
    rippleBrands: ["Aura Naturals (CS)"],
    suggestedResolutions: [
      {
        employeeId: "emp-07",
        name: "Tanvi Gokhale",
        podName: "Pod Alpha",
        fitReason: "Same pod CS skill; capacity 1/3 on 2026-06-08",
        currentLoad: 1,
        maxLoad: 3,
      },
      {
        employeeId: "emp-01",
        name: "Aarav Deshmukh",
        podName: "Pod Alpha",
        fitReason: "Pod Alpha Lead; free capacity 0/3",
        currentLoad: 0,
        maxLoad: 3,
      },
    ],
    status: "UNRESOLVED",
  },
  {
    id: "cnf-05",
    month: "2026-06",
    severity: "HARD",
    ruleCode: "COVERAGE_GAP_ZERO",
    date: "2026-06-17",
    brandId: "br-25",
    processId: "proc-cs",
    affectedEmployeeIds: ["emp-21"],
    shortExplanation: "Siddharth Verma on approved comp-off; Verve Athletics CS at 0/1",
    fullExplanation:
      "Siddharth Verma is taking an approved Comp-Off on 2026-06-17 after working the 2026-06-15 holiday. Verve Athletics CS drops to 0/1 without backup coverage.",
    rippleBrands: ["Verve Athletics (CS)"],
    suggestedResolutions: [
      {
        employeeId: "emp-22",
        name: "Sneha Menon",
        podName: "Pod Delta",
        fitReason: "Pod Delta Lead with backup CS assignment on Verve Athletics",
        currentLoad: 0,
        maxLoad: 3,
      },
    ],
    status: "UNRESOLVED",
  },
  {
    id: "cnf-06",
    month: "2026-06",
    severity: "HARD",
    ruleCode: "COVERAGE_GAP_ZERO",
    date: "2026-06-12",
    brandId: "br-22",
    processId: "proc-ndr",
    affectedEmployeeIds: ["emp-12"],
    shortExplanation: "Manish Yadav on leave; NourishBox NDR drops to 0/1",
    fullExplanation:
      "Manish Yadav is the sole NDR specialist for NourishBox. Approved leave on 2026-06-12 leaves NDR uncovered while CS and ACC remain covered.",
    rippleBrands: ["NourishBox (NDR)"],
    suggestedResolutions: [
      {
        employeeId: "emp-11",
        name: "Shruti Tiwari",
        podName: "Pod Beta",
        fitReason: "Already on NourishBox (CS + ACC, 2/3 load); can cover NDR if workload cap allows",
        currentLoad: 2,
        maxLoad: 3,
      },
    ],
    status: "UNRESOLVED",
  },
  {
    id: "cnf-07",
    month: "2026-06",
    severity: "SOFT",
    ruleCode: "PUBLIC_HOLIDAY_WORKED_COMP_OFF_ELIGIBLE",
    date: "2026-06-15",
    brandId: "br-01",
    processId: "proc-cs",
    affectedEmployeeIds: ["emp-02", "emp-21"],
    shortExplanation: "2 specialists scheduled on Public Holiday (365-day rule); comp-off owed",
    fullExplanation:
      "Ananya Sharma (Kaveri Botanics) and Siddharth Verma (Verve Athletics) are scheduled on 2026-06-15 due to 365-day client calendars. Both accrue 1 comp-off credit.",
    rippleBrands: ["Kaveri Botanics (CS)", "Verve Athletics (CS)"],
    suggestedResolutions: [],
    status: "ACKNOWLEDGED",
  },
  {
    id: "cnf-08",
    month: "2026-06",
    severity: "SOFT",
    ruleCode: "PREFERRED_OFF_VIOLATED",
    date: "2026-06-20",
    brandId: "br-23",
    processId: "proc-ndr",
    affectedEmployeeIds: ["emp-17"],
    shortExplanation: "Ishita Bose working Saturday (preferred off day) for LoomCraft NDR",
    fullExplanation:
      "Ishita Bose prefers Saturdays off, but LoomCraft Studio NDR operates Mon–Sat. Hard client coverage overrides her soft Saturday preference.",
    rippleBrands: ["LoomCraft Studio (NDR)"],
    suggestedResolutions: [],
    status: "ACKNOWLEDGED",
  },
];

export const MOCK_GLOBAL_RULES: GlobalSchedulingRule[] = [
  {
    id: "gr-01",
    category: "HARD",
    key: "weekly_off_vs_coverage",
    label: "Weekly off vs. required client coverage",
    description:
      "Controls how the generator behaves when a dedicated single-owner employee's weekly off falls on a 365-day brand requirement.",
    mode: "STRICT",
    options: ["STRICT", "OVERRIDE_WITH_WARNING"],
  },
  {
    id: "gr-02",
    category: "HARD",
    key: "approved_leave_lock",
    label: "Approved leaves & comp-offs are non-overridable",
    description: "Employees on approved Planned Leave or Comp-Off can never be auto-scheduled.",
    mode: "STRICT",
  },
  {
    id: "gr-03",
    category: "HARD",
    key: "max_daily_workload",
    label: "Enforce per-employee max daily brand-process workload",
    description: "Prevents DOUBLE_BOOKING_OVERLAP when an employee exceeds their daily unit cap (default 3).",
    mode: "STRICT",
  },
  {
    id: "gr-04",
    category: "SOFT",
    key: "preferred_off_respect",
    label: "Prefer employee preferred weekly-off day when spare capacity exists",
    description: "Optimizes off-day assignment toward employee preference unless required by hard coverage.",
    mode: "ENABLED",
  },
  {
    id: "gr-05",
    category: "SOFT",
    key: "fair_off_distribution",
    label: "Balance weekend & holiday shifts across multi-owner teams",
    description: "Distributes Sunday/holiday working days evenly within shared-process brands.",
    mode: "ENABLED",
  },
  {
    id: "gr-06",
    category: "SOFT",
    key: "comp_off_accrual_flag",
    label: "Flag comp-off eligibility when working a Public Holiday",
    description: "Raises a soft advisory whenever an employee works a 365-day brand on a public holiday.",
    mode: "ENABLED",
  },
];

export const MOCK_ASSUMPTIONS: AssumptionItem[] = [
  {
    id: "asm-01",
    title: "1. Single-owner brands on 365-day or 7-day calendars",
    decision:
      "Default to Strict Weekly Off (Option A): respect the dedicated employee's weekly off and raise a HARD coverage gap with ranked backup/floater recommendations.",
    rationale:
      "Silently overriding an employee's weekly off hides genuine understaffing. Making this a configurable toggle (Strict vs. Override with warning) in Calendars & Rules lets ops managers model both policies explicitly.",
    configurableIn: "Calendars & Rules -> Hard Constraints -> Weekly off vs. required coverage",
  },
  {
    id: "asm-02",
    title: "2. Double-booking & multi-brand concurrency",
    decision:
      "Use one general operational shift for v1 and detect DOUBLE_BOOKING_OVERLAP via a configurable max_daily_workload per employee (default: 3 brand-process units/day).",
    rationale:
      "Single-owner employees routinely manage CS + ACC + NDR for their brand on the same day, and multi-brand specialists handle 2–3 small brands concurrently. Shift-window modeling (Morning/Evening) is a clean future extension on BrandProcessRule.",
    configurableIn: "Team -> Employee Profile (maxDailyWorkload) & Settings",
  },
  {
    id: "asm-03",
    title: "3. Public holiday overlapping with weekly off",
    decision:
      "A public holiday falling on an employee's regular weekly off counts as their weekly off (no extra holiday carried forward). Working on a public holiday for a 365-day brand flags comp-off eligibility.",
    rationale:
      "Aligns with standard Indian D2C operations practice while surfacing earned comp-offs clearly to Pod Leads.",
    configurableIn: "Leaves & Holidays & Global Rules",
  },
  {
    id: "asm-04",
    title: "4. Role switching without login",
    decision:
      "Provide an instant Role Switcher (Ops Manager / Pod Lead) in the top bar without authentication barriers.",
    rationale:
      "Allows evaluators to inspect company-wide controls and pod-scoped operational views immediately without credential friction.",
    configurableIn: "Top Bar -> Role Switcher",
  },
  {
    id: "asm-05",
    title: "5. Demand vs. Supply conceptual separation",
    decision:
      "Operating calendars and headcount overrides live on Brand+Process rules (Demand); weekly offs, leaves, and workload caps live on Employees (Supply).",
    rationale:
      "Prevents coupling client SLAs to individual employee schedules and enables accurate multi-brand ripple impact analysis.",
    configurableIn: "Brands & Processes / Calendars & Rules / Team",
  },
];

export const MOCK_ORG_SETTINGS: OrgSettings = {
  organizationName: "Datastraw Operations",
  defaultMaxDailyWorkload: 3,
  defaultMaxWorkingDaysPerWeek: 6,
  defaultWeeklyOffDay: 0,
  publishRequiresZeroHardConflicts: true,
};

// Deterministic generator for June 2026 static mock grid (32 employees x 30 days)
const HOLIDAY_DATES = new Set(MOCK_PUBLIC_HOLIDAYS.filter((h) => h.isActive).map((h) => h.date));

function buildJune2026MockEntries(): RosterEntry[] {
  const entries: RosterEntry[] = [];
  const conflictByEmpDate = new Map<string, RosterConflict>();
  for (const c of MOCK_CONFLICTS) {
    for (const empId of c.affectedEmployeeIds) {
      conflictByEmpDate.set(`${empId}|${c.date}`, c);
    }
  }

  for (let day = 1; day <= 30; day++) {
    const dd = String(day).padStart(2, "0");
    const date = `2026-06-${dd}`;
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    const isHoliday = HOLIDAY_DATES.has(date);

    for (const emp of MOCK_EMPLOYEES) {
      const primaryAssignments = MOCK_ASSIGNMENTS.filter(
        (a) => a.employeeId === emp.id && a.isPrimary
      );
      const allocations: RosterEntryAllocation[] = primaryAssignments.map((a) => ({
        brandId: a.brandId,
        processId: a.processId,
      }));

      // Check approved leaves / comp-offs
      const approvedLeave = MOCK_LEAVES.find(
        (l) =>
          l.employeeId === emp.id &&
          l.status === "APPROVED" &&
          date >= l.startDate &&
          date <= l.endDate
      );

      let code: RosterEntry["code"] = "W";
      let note: string | undefined;

      if (approvedLeave) {
        code = approvedLeave.type === "COMP_OFF" ? "CO" : "L";
        note = approvedLeave.reason;
      } else if (emp.weeklyOffDays.includes(weekday)) {
        code = "WO";
      } else if (isHoliday) {
        // Check if any primary assignment runs on a 365-day calendar
        const has365 = primaryAssignments.some((a) => {
          const rule = MOCK_BRAND_PROCESS_RULES.find(
            (r) => r.brandId === a.brandId && r.processId === a.processId
          );
          return rule?.calendarId === "cal-365";
        });
        if (has365) {
          code = "W";
          note = "Working public holiday (365-day client SLA — comp-off eligible)";
        } else {
          code = "PH";
          note = MOCK_PUBLIC_HOLIDAYS.find((h) => h.date === date)?.name;
        }
      } else if (primaryAssignments.length === 0) {
        // Pod Lead / floater with no primary brand is on standby/working pool unless off
        code = "W";
        note = "Pod Lead / floater capacity pool";
      }

      const conflict = conflictByEmpDate.get(`${emp.id}|${date}`);

      entries.push({
        id: `ent-${emp.id}-${date}`,
        month: "2026-06",
        date,
        employeeId: emp.id,
        code,
        allocations: code === "W" ? allocations : [],
        hasConflict: Boolean(conflict),
        conflictSeverity: conflict?.severity,
        isManualOverride: false,
        note,
      });
    }
  }

  return entries;
}

export const MOCK_ROSTER_ENTRIES_JUNE_2026: RosterEntry[] = buildJune2026MockEntries();
