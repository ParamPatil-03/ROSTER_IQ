/**
 * ROSTER-IQ Seed Dataset (Datastraw Operations — January 2027)
 *
 * Key Demo Scenarios:
 * (a) Single-owner 365-day brand: Kaveri Botanics (`br-01`) owned by Ananya Sharma (`emp-02`), with backup Aarav Deshmukh (`emp-01`).
 * (b) 3-employee brand with 3 different processes: Verve Athletics (`br-25`) & LoomCraft Studio (`br-23`).
 * (c) Process shared by 2 employees (min headcount 2): Aura Naturals (`br-21` CS: `emp-04`, `emp-05`) & NourishBox (`br-22` CS: `emp-10`, `emp-11`).
 * (d) Employee assigned to 2+ brands: Divya Pillai (`emp-03` -> `br-02`, `br-07`), Karthik Rao (`emp-09` -> `br-05`, `br-06`), Meera Joshi (`emp-14` -> `br-04`, `br-12`).
 * (e) Brand closed on Sundays & public holidays: Aaranya Organics (`br-03`, `cal-mon-sat-ex-ph`).
 */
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
} from "./types";

export const DEMO_MONTH = "2027-01";
export const MOCK_ACTIVE_MONTH = DEMO_MONTH;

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
  { id: "emp-01", name: "Aarav Deshmukh", email: "aarav.d@datastraw.ops", podId: "pod-alpha", isPodLead: true, active: true, weeklyOffDays: [6], preferredOffDays: [6], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-02", name: "Ananya Sharma", email: "ananya.s@datastraw.ops", podId: "pod-alpha", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-03", name: "Divya Pillai", email: "divya.p@datastraw.ops", podId: "pod-alpha", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-04", name: "Pooja Bansal", email: "pooja.b@datastraw.ops", podId: "pod-alpha", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-05", name: "Kunal Mehta", email: "kunal.m@datastraw.ops", podId: "pod-alpha", isPodLead: false, active: true, weeklyOffDays: [3], preferredOffDays: [], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3, weeklyOffMode: "FLEXIBLE" },
  { id: "emp-06", name: "Ritu Saxena", email: "ritu.s@datastraw.ops", podId: "pod-alpha", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-07", name: "Tanvi Gokhale", email: "tanvi.g@datastraw.ops", podId: "pod-alpha", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },

  // Pod Beta (6)
  { id: "emp-08", name: "Priya Nair", email: "priya.n@datastraw.ops", podId: "pod-beta", isPodLead: true, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-09", name: "Karthik Rao", email: "karthik.r@datastraw.ops", podId: "pod-beta", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-10", name: "Nikhil Chawla", email: "nikhil.c@datastraw.ops", podId: "pod-beta", isPodLead: false, active: true, weeklyOffDays: [2], preferredOffDays: [], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3, weeklyOffMode: "FLEXIBLE" },
  { id: "emp-11", name: "Shruti Tiwari", email: "shruti.t@datastraw.ops", podId: "pod-beta", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3, weeklyOffMode: "FLEXIBLE" },
  { id: "emp-12", name: "Manish Yadav", email: "manish.y@datastraw.ops", podId: "pod-beta", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-13", name: "Aditi Kulkarni", email: "aditi.k@datastraw.ops", podId: "pod-beta", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },

  // Pod Gamma (7)
  { id: "emp-14", name: "Meera Joshi", email: "meera.j@datastraw.ops", podId: "pod-gamma", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-15", name: "Rohan Kulkarni", email: "rohan.k@datastraw.ops", podId: "pod-gamma", isPodLead: true, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-16", name: "Tarun Malhotra", email: "tarun.m@datastraw.ops", podId: "pod-gamma", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-17", name: "Ishita Bose", email: "ishita.b@datastraw.ops", podId: "pod-gamma", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [4], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-18", name: "Harsh Vardhan", email: "harsh.v@datastraw.ops", podId: "pod-gamma", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-19", name: "Kavita Krishnan", email: "kavita.k@datastraw.ops", podId: "pod-gamma", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-20", name: "Pranav Bhatia", email: "pranav.b@datastraw.ops", podId: "pod-gamma", isPodLead: false, active: true, weeklyOffDays: [0], preferredOffDays: [0], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },

  // Pod Delta (6)
  { id: "emp-21", name: "Siddharth Verma", email: "siddharth.v@datastraw.ops", podId: "pod-delta", isPodLead: false, active: true, weeklyOffDays: [1], preferredOffDays: [1], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
  { id: "emp-22", name: "Sneha Menon", email: "sneha.m@datastraw.ops", podId: "pod-delta", isPodLead: true, active: true, weeklyOffDays: [6], preferredOffDays: [6], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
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
  { id: "emp-32", name: "Pallavi Deshpande", email: "pallavi.d@datastraw.ops", podId: "pod-epsilon", isPodLead: false, active: true, weeklyOffDays: [2], preferredOffDays: [2], maxWorkingDaysPerWeek: 6, maxDailyWorkload: 3 },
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
    specificDate: "2027-01-20",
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
  // Same-pod Pod Lead / Floater backup assignments (non-primary, Pass 2 on demand)
  { id: "asg-39", employeeId: "emp-01", brandId: "br-01", processId: "proc-cs", isPrimary: false },
  { id: "asg-40", employeeId: "emp-01", brandId: "br-01", processId: "proc-acc", isPrimary: false },
  { id: "asg-41", employeeId: "emp-01", brandId: "br-21", processId: "proc-cs", isPrimary: false },
  { id: "asg-42", employeeId: "emp-07", brandId: "br-21", processId: "proc-cs", isPrimary: false },
  { id: "asg-43", employeeId: "emp-08", brandId: "br-22", processId: "proc-cs", isPrimary: false },
  { id: "asg-44", employeeId: "emp-22", brandId: "br-25", processId: "proc-cs", isPrimary: false },
  { id: "asg-45", employeeId: "emp-22", brandId: "br-25", processId: "proc-acc", isPrimary: false },
  { id: "asg-46", employeeId: "emp-27", brandId: "br-20", processId: "proc-cs", isPrimary: false },
  { id: "asg-47", employeeId: "emp-32", brandId: "br-18", processId: "proc-cs", isPrimary: false },
  { id: "asg-48", employeeId: "emp-08", brandId: "br-06", processId: "proc-ndr", isPrimary: false },
];

export const MOCK_PUBLIC_HOLIDAYS: PublicHoliday[] = [
  { id: "ph-01", date: "2026-12-25", name: "Christmas Day", isActive: true },
  { id: "ph-02", date: "2027-01-01", name: "New Year's Day", isActive: true },
  { id: "ph-03", date: "2027-01-26", name: "Republic Day", isActive: true },
  { id: "ph-04", date: "2027-08-15", name: "Independence Day", isActive: true },
  { id: "ph-05", date: "2027-10-02", name: "Gandhi Jayanti", isActive: true },
];

export const MOCK_LEAVES: LeaveRecord[] = [
  {
    id: "lv-01",
    employeeId: "emp-28", // Deepak Chauhan (Banyan Pet Care single-owner — creates 1 HARD gap)
    type: "PLANNED_LEAVE",
    startDate: "2027-01-12",
    endDate: "2027-01-12",
    status: "APPROVED",
    reason: "Family function in Jaipur",
  },
  {
    id: "lv-02",
    employeeId: "emp-09", // Karthik Rao (Nizam Coffee + Deccan Roasters — creates 2 HARD gaps + 1 ripple)
    type: "PLANNED_LEAVE",
    startDate: "2027-01-19",
    endDate: "2027-01-19",
    status: "APPROVED",
    reason: "Personal appointment",
  },
  {
    id: "lv-03",
    employeeId: "emp-10", // Nikhil Chawla (NourishBox CS — covered by Shruti + Priya Nair backup)
    type: "PLANNED_LEAVE",
    startDate: "2027-01-14",
    endDate: "2027-01-14",
    status: "APPROVED",
    reason: "Planned day off",
  },
  {
    id: "lv-04",
    employeeId: "emp-05", // Kunal Mehta (Aura Naturals CS — covered by Pooja + Tanvi backup)
    type: "COMP_OFF",
    startDate: "2027-01-08",
    endDate: "2027-01-08",
    status: "APPROVED",
    reason: "Compensatory off for holiday coverage",
  },
  {
    id: "lv-05",
    employeeId: "emp-06", // Ritu Saxena (pending — does not block)
    type: "PLANNED_LEAVE",
    startDate: "2027-01-22",
    endDate: "2027-01-23",
    status: "PENDING",
    reason: "Outstation travel (pending Pod Lead sign-off)",
  },
  {
    id: "lv-06",
    employeeId: "emp-14", // Meera Joshi (rejected — does not block)
    type: "PLANNED_LEAVE",
    startDate: "2027-01-15",
    endDate: "2027-01-15",
    status: "REJECTED",
    reason: "Personal leave (declined due to peak dispatch)",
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
    category: "Scheduling rules",
    status: "Configurable",
    configHref: "/rules",
  },
  {
    id: "asm-02",
    title: "2. Double-booking & multi-brand concurrency",
    decision:
      "Use one general operational shift for v1 and detect DOUBLE_BOOKING_OVERLAP via a configurable max_daily_workload per employee (default: 3 brand-process units/day).",
    rationale:
      "Single-owner employees routinely manage CS + ACC + NDR for their brand on the same day, and multi-brand specialists handle 2–3 small brands concurrently. Shift-window modeling (Morning/Evening) is a clean future extension on BrandProcessRule.",
    configurableIn: "Team -> Employee Profile (maxDailyWorkload) & Settings",
    category: "Allocation and backups",
    status: "Configurable",
    configHref: "/team",
  },
  {
    id: "asm-03",
    title: "3. Public holiday overlapping with weekly off",
    decision:
      "A public holiday falling on an employee's regular weekly off counts as their weekly off (no extra holiday carried forward). Working on a public holiday for a 365-day brand flags comp-off eligibility.",
    rationale:
      "Aligns with standard Indian D2C operations practice while surfacing earned comp-offs clearly to Pod Leads.",
    configurableIn: "Leaves & Holidays & Global Rules",
    category: "Leaves and holidays",
    status: "Configurable",
    configHref: "/leaves",
  },
  {
    id: "asm-04",
    title: "4. Role switching without login",
    decision:
      "Provide an instant Role Switcher (Ops Manager / Pod Lead) in the top bar without authentication barriers.",
    rationale:
      "Allows evaluators to inspect company-wide controls and pod-scoped operational views immediately without credential friction.",
    configurableIn: "Top Bar -> Role Switcher",
    category: "Data and system",
    status: "Fixed",
    configHref: "/overview",
  },
  {
    id: "asm-05",
    title: "5. Demand vs. Supply conceptual separation",
    decision:
      "Operating calendars and headcount overrides live on Brand+Process rules (Demand); weekly offs, leaves, and workload caps live on Employees (Supply).",
    rationale:
      "Prevents coupling client SLAs to individual employee schedules and enables accurate multi-brand ripple impact analysis.",
    configurableIn: "Brands & Processes / Calendars & Rules / Team",
    category: "Coverage and demand",
    status: "Fixed",
    configHref: "/brands",
  },
  {
    id: "asm-06",
    title: "6. Inactive employees & leave precedence",
    decision:
      "Inactive employees are excluded from roster generation and validation. Only APPROVED leaves block; overlapping records resolve as UNAVAILABLE > PLANNED_LEAVE > COMP_OFF.",
    rationale:
      "Pending or rejected leave requests must not drop client coverage prematurely, while hard unavailability always takes precedence.",
    configurableIn: "Team & Leaves",
    category: "Leaves and holidays",
    status: "Configurable",
    configHref: "/leaves",
  },
  {
    id: "asm-07",
    title: "7. Cross-month continuity & partial weeks",
    decision:
      "Monthly rosters are planned independently per calendar month (cross-month streaks are not tracked). Partial weeks at month edges require floor(daysInPartialWeek / 7 * minWeeklyOffsPer7Days) offs.",
    rationale:
      "Keeps monthly generation pure and self-contained without requiring prior-month roster history.",
    configurableIn: "Engine Settings (minWeeklyOffsPer7Days)",
    category: "Scheduling rules",
    status: "Configurable",
    configHref: "/rules",
  },
  {
    id: "asm-08",
    title: "8. Primary owners vs. backup (non-primary) floaters",
    decision:
      "Assignments with isPrimary = true are allocated daily in Pass 1. Assignments with isPrimary = false (backups/floaters) are allocated in Pass 2 only when a slot is still below requiredHeadcount.",
    rationale:
      "Prevents backup/floater specialists from being consumed unnecessarily on normal days when primary owners meet the minimum.",
    configurableIn: "Brands & Processes -> Assignments (Primary vs. Backup)",
    category: "Allocation and backups",
    status: "Configurable",
    configHref: "/brands",
  },
];

export const MOCK_ORG_SETTINGS: OrgSettings = {
  organizationName: "Datastraw Operations",
  defaultMaxDailyWorkload: 3,
  defaultMaxWorkingDaysPerWeek: 6,
  defaultWeeklyOffDay: 0,
  publishRequiresZeroHardConflicts: true,
};
