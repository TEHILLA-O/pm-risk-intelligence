import type { Category, Effort } from "@/lib/types";

export type Rule = {
  category: Category;
  label: string;
  keywords: string[];
  probability: 1 | 2 | 3 | 4 | 5;
  impact: 1 | 2 | 3 | 4 | 5;
  lead: string;
};

export const RULES: Rule[] = [
  {
    category: "schedule",
    label: "Schedule slip",
    keywords: ["delay", "delayed", "slip", "slips", "slipped", "late", "behind", "blocked", "blocker"],
    probability: 4,
    impact: 4,
    lead: "The schedule is moving the wrong way.",
  },
  {
    category: "budget",
    label: "Budget pressure",
    keywords: ["overrun", "budget", "overspend", "invoice", "invoices", "fee", "fees"],
    probability: 3,
    impact: 4,
    lead: "The numbers and the plan are pulling apart.",
  },
  {
    category: "vendor",
    label: "Vendor dependency",
    keywords: ["vendor", "vendors", "supplier", "suppliers", "contractor", "contractors"],
    probability: 4,
    impact: 3,
    lead: "A vendor is on the critical path.",
  },
  {
    category: "scope",
    label: "Scope expansion",
    keywords: ["scope", "change request", "extra feature", "new feature"],
    probability: 3,
    impact: 3,
    lead: "The work is growing past the promise.",
  },
  {
    category: "people",
    label: "Capacity gap",
    keywords: ["resign", "resigned", "capacity", "understaffed", "overload", "overloaded", "sick"],
    probability: 3,
    impact: 4,
    lead: "The team does not have the people the plan assumes.",
  },
  {
    category: "quality",
    label: "Quality regression",
    keywords: ["defect", "defects", "bug", "bugs", "regression"],
    probability: 3,
    impact: 3,
    lead: "Quality is slipping on a path the client will notice.",
  },
  {
    category: "compliance",
    label: "Compliance exposure",
    keywords: ["audit", "compliance", "gdpr", "counsel", "legal"],
    probability: 2,
    impact: 5,
    lead: "A compliance or counsel gap is holding the work.",
  },
  {
    category: "technical",
    label: "Technical instability",
    keywords: ["outage", "unstable", "incident", "rollback"],
    probability: 3,
    impact: 4,
    lead: "A technical path is unstable.",
  },
  {
    category: "stakeholder",
    label: "Decision delay",
    keywords: ["stakeholder", "stakeholders", "approver", "approval", "unavailable"],
    probability: 3,
    impact: 3,
    lead: "A decision is waiting on someone who is not in the work.",
  },
];

export const PLAYBOOK: Record<
  Category,
  {
    mitigations: { action: string; effort: Effort }[];
    triggers: { condition: string; threshold: string }[];
  }
> = {
  schedule: {
    mitigations: [
      { action: "Replan the critical path with the client and publish a revised date", effort: "medium" },
      { action: "Remove a nonessential slice so the committed date can hold", effort: "medium" },
    ],
    triggers: [
      { condition: "The milestone slips again", threshold: "More than 5 days past the agreed date" },
      { condition: "A blocker is still open at the next checkpoint", threshold: "No owner and no date" },
    ],
  },
  budget: {
    mitigations: [
      { action: "Rebuild the forecast with finance and freeze new spend", effort: "medium" },
      { action: "Show the client the gap and agree what drops", effort: "small" },
    ],
    triggers: [
      { condition: "Forecast spend crosses the agreed line", threshold: "80 percent of the budget" },
      { condition: "A new fee lands without a contract change", threshold: "Any increase over the signed rate" },
    ],
  },
  vendor: {
    mitigations: [
      { action: "Set a dated checkpoint with the vendor and name a fallback", effort: "small" },
      { action: "Send the account lead a short note on the impact of another slip", effort: "small" },
    ],
    triggers: [
      { condition: "The vendor misses the next promised date", threshold: "Any miss after the last written date" },
      { condition: "No fallback owner is named", threshold: "Still unnamed at the weekly review" },
    ],
  },
  scope: {
    mitigations: [
      { action: "Log the new ask as a change and price it before building", effort: "small" },
      { action: "Hold the original promise and park the extra work", effort: "medium" },
    ],
    triggers: [
      { condition: "A new ask arrives without a trade", threshold: "Any request that adds effort" },
    ],
  },
  people: {
    mitigations: [
      { action: "Name a second person for the critical path this week", effort: "medium" },
      { action: "Move work off the overloaded role and say what slips", effort: "medium" },
    ],
    triggers: [
      { condition: "The only person who knows the path is away", threshold: "More than 2 days" },
    ],
  },
  quality: {
    mitigations: [
      { action: "Stop the release until the failing path is retested", effort: "small" },
      { action: "Add a check that would have caught this before the client did", effort: "medium" },
    ],
    triggers: [
      { condition: "The same defect returns", threshold: "A second report after the fix" },
    ],
  },
  compliance: {
    mitigations: [
      { action: "Pause the related flow until counsel confirms the wording", effort: "small" },
      { action: "Record the gap and the date counsel promised an answer", effort: "small" },
    ],
    triggers: [
      { condition: "Counsel has not answered", threshold: "Past the promised date" },
    ],
  },
  technical: {
    mitigations: [
      { action: "Isolate the unstable path and give the team a workaround", effort: "medium" },
      { action: "Agree a fix date and a rollback if the fix slips", effort: "medium" },
    ],
    triggers: [
      { condition: "The unstable path fails again", threshold: "A second failure this week" },
    ],
  },
  stakeholder: {
    mitigations: [
      { action: "Book a decision slot with the named approver this week", effort: "small" },
      { action: "Write the decision needed in one sentence and send it ahead", effort: "small" },
    ],
    triggers: [
      { condition: "The approver misses the booked slot", threshold: "No decision recorded" },
    ],
  },
};
