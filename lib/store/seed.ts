import { daysAgo, isoDate, addUtcDays } from "@/lib/format";
import type {
  Draft,
  HistoryPoint,
  MakeOutboxItem,
  Mitigation,
  Project,
  ProjectUpdate,
  Risk,
  RiskStatus,
  RunSummary,
  Score,
  Trigger,
  UpdateSource,
} from "@/lib/types";

export type Seed = {
  projects: Project[];
  updates: ProjectUpdate[];
  risks: Risk[];
  drafts: Draft[];
  outbox: MakeOutboxItem[];
  lastRun: RunSummary;
};

export function buildSeed(now: Date): Seed {
  const projects: Project[] = [
    { id: "prj_meridian", name: "Meridian mobile refresh", client: "Meridian Bank", lead: "Jonah Hale", phase: "Build", health: "pressure" },
    { id: "prj_atlas", name: "Atlas passenger app", client: "Atlas Rail", lead: "Noor Elbaz", phase: "Pilot", health: "pressure" },
    { id: "prj_keel", name: "Keel storefront", client: "Keel Goods", lead: "Mateo Cruz", phase: "Campaign", health: "watch" },
    { id: "prj_northwind", name: "Northwind portal", client: "Northwind Health", lead: "Priya Raman", phase: "Rollout", health: "watch" },
    { id: "prj_vesper", name: "Vesper booking", client: "Vesper Hotels", lead: "Ellis Ward", phase: "Build", health: "watch" },
    { id: "prj_solace", name: "Solace claims desk", client: "Solace Insurance", lead: "Jonah Hale", phase: "Rules", health: "pressure" },
    { id: "prj_brightpath", name: "Brightpath classroom", client: "Brightpath Schools", lead: "Sable Quinn", phase: "Content", health: "steady" },
    { id: "prj_harbor", name: "Harbor wayfinding", client: "Harbor Civic", lead: "Mateo Cruz", phase: "Prototype", health: "steady" },
  ];

  const updates: ProjectUpdate[] = [
    note("upd_meridian_sandbox_1", "prj_meridian", "status_note", "Vendor sandbox still closed", "The payments vendor still has not opened the sandbox. Friday was the third promised date. The card flow cannot be tested, and the client demo on 12 Dec slips if this stays closed.", "Amira Solano", 6, true),
    note("upd_meridian_sandbox_2", "prj_meridian", "google_sheets", "Payments vendor sandbox still closed", "Sheet row from the Friday status. The vendor missed the date again and sent no new credentials.", "Jonah Hale", 2, true, "sheet:meridian:sandbox"),
    note("upd_atlas_hw_1", "prj_atlas", "ticket", "Station pilot hardware arrives late", "The kiosk supplier moved the station pilot hardware out by a week. Installers are booked and there is no second supplier.", "Owen Briggs", 5, true, "ticket:ATLAS 214", "ATLAS 214"),
    note("upd_atlas_hw_2", "prj_atlas", "status_note", "Station pilot hardware slips again", "Same supplier, same hardware, another slip. The pilot install on 18 Dec is now tight.", "Noor Elbaz", 2, true),
    note("upd_keel_traffic", "prj_keel", "status_note", "December campaign traffic plan is still a sketch", "The December campaign needs a traffic plan. The current sketch assumes last year's peak, and the edge cache budget is already spoken for.", "Mateo Cruz", 3, true),
    note("upd_bright_consent", "prj_brightpath", "notion", "Guardian consent copy is unfinished", "Guardian consent language is still with legal. The parent invite cannot ship until the wording is approved.", "Sable Quinn", 2, true, "notion:consent"),
    note("upd_solace_rules", "prj_solace", "status_note", "Claims rules disagree with the policy", "Claims rules in the service disagree with the policy the client signed. Adjusters used both this week and two cases paid out on different logic.", "Jonah Hale", 20, true),
    note("upd_north_roster", "prj_northwind", "google_sheets", "Clinic roster export fails each Monday", "The Monday roster export from the clinic system failed again. Staff arrived to an empty list and the front desk rebuilt it by hand.", "Priya Raman", 12, true, "sheet:northwind:roster"),
    note("upd_vesper_rates", "prj_vesper", "ticket", "Rate plans show two prices", "Rate plans are duplicated in the booking engine. A room can show two prices, and the cheaper one is not always the contracted rate.", "Ellis Ward", 16, true, "ticket:VESPER 88", "VESPER 88"),
    note("upd_harbor_icons", "prj_harbor", "status_note", "Wayfinding icons fail in daylight", "Wayfinding icons on the glass prototypes fail contrast in daylight. The civic team noticed it on the waterfront walk.", "Mateo Cruz", 14, true),
    note("upd_meridian_a11y", "prj_meridian", "status_note", "Accessibility findings are still open", "The accessibility audit is parked until the sandbox work clears. October findings are still open, including focus order on the payment sheet.", "Owen Briggs", 18, true),
    note("upd_keel_photo", "prj_keel", "notion", "Hero photography is still unlicensed", "Hero photography is still unlicensed. The publisher will not clear the campaign page until there is written permission.", "Helen Cho", 10, true, "notion:photo"),
    note("upd_vesper_tone", "prj_vesper", "status_note", "Loyalty copy sounds like two brands", "Loyalty copy sounds like two different brands. The tone in the app and the tone in the receipt do not match.", "Ellis Ward", 9, true),
    note("upd_harbor_permit", "prj_harbor", "ticket", "Waterfront permit is unsigned", "The permit for the waterfront prototypes is still unsigned. Fabrication cannot start until the civic office returns it.", "Mateo Cruz", 8, true, "ticket:HARBOR 12", "HARBOR 12"),
    note("upd_meridian_demo", "prj_meridian", "status_note", "Client demo of the transfer flow", "The sprint demo went well. The client liked the transfer flow prototype and had no new asks.", "Amira Solano", 1, true),
    note("upd_solace_access", "prj_solace", "status_note", "Test environment access was rotated", "Shared passwords on the test environment were rotated and the old ones revoked. The team confirmed login this morning.", "Helen Cho", 16, true),
    note("upd_north_font", "prj_northwind", "status_note", "Font license is in place", "The font license landed and the portal no longer depends on a trial file.", "Priya Raman", 15, true),
    note("upd_harbor_tiles", "prj_harbor", "google_sheets", "Map tile quota was raised", "The map provider raised the tile quota. Prototype screens no longer go blank after a long walk.", "Mateo Cruz", 15, true, "sheet:harbor:tiles"),
    note("upd_bright_browser", "prj_brightpath", "status_note", "Legacy browser support was dropped", "The school accepted that the old browser will not be supported. The residual is documented.", "Sable Quinn", 20, true),
    note("upd_atlas_again", "prj_atlas", "status_note", "Station pilot hardware slips another week", "The pilot install is still blocked, same as the last note. Installers stay booked for 18 Dec and there is still no second supplier.", "Noor Elbaz", 0, false),
    note("upd_vesper_fees", "prj_vesper", "google_sheets", "Payment fees no longer match the contract", "The payment provider raised transaction fees. The contract still prices the old rate, and finance has not agreed a pass through.", "Helen Cho", 0, false, "sheet:vesper:fees"),
  ].map(({ days, ...update }) => ({ ...update, happenedAt: daysAgo(now, days) }));

  const risks: Risk[] = [
    risk({
      id: "risk_sandbox",
      projectId: "prj_meridian",
      title: "Vendor sandbox still closed",
      summary: "The payments vendor has missed three promised dates for the sandbox. The card flow cannot be tested, and the client demo on 12 Dec slips if this stays closed.",
      category: "vendor",
      probability: 4,
      impact: 5,
      status: "emerging",
      owner: "Jonah Hale",
      reviewIn: 4,
      openedDays: 6,
      updatedDays: 1,
      triggers: [
        ["Sandbox is still closed at the Friday checkpoint", "No working credentials by the checkpoint"],
        ["No fallback path is named", "Still unnamed at the weekly review"],
      ],
      mitigations: [
        ["Set a dated checkpoint with the vendor and name a fallback", "Jonah Hale", "small", "proposed"],
        ["Send the account lead a short note on the impact of another slip", "Amira Solano", "small", "proposed"],
      ],
      signals: [
        ["upd_meridian_sandbox_1", "The payments vendor still has not opened the sandbox.", 6],
        ["upd_meridian_sandbox_2", "The vendor missed the date again and sent no new credentials.", 2],
      ],
      history: [
        [6, 3, 5, "emerging"],
        [1, 4, 5, "emerging"],
      ],
    }),
    risk({
      id: "risk_hardware",
      projectId: "prj_atlas",
      title: "Station pilot hardware arrives late",
      summary: "The kiosk supplier slipped the station pilot hardware. Installers are booked for 18 Dec and there is no second supplier.",
      category: "schedule",
      probability: 4,
      impact: 4,
      status: "emerging",
      owner: "Noor Elbaz",
      reviewIn: 5,
      openedDays: 5,
      updatedDays: 2,
      triggers: [
        ["The hardware slips again", "Any further move past 18 Dec"],
        ["Installers have no gear on the booked day", "Missing kit the day before install"],
      ],
      mitigations: [
        ["Ask the supplier for a written ship date and a partial delivery", "Noor Elbaz", "small", "proposed"],
        ["Line up a rental kit so the pilot date can hold", "Owen Briggs", "medium", "proposed"],
      ],
      signals: [
        ["upd_atlas_hw_1", "The kiosk supplier moved the station pilot hardware out by a week.", 5],
        ["upd_atlas_hw_2", "Same supplier, same hardware, another slip.", 2],
      ],
      history: [
        [5, 3, 4, "emerging"],
        [2, 4, 4, "emerging"],
      ],
    }),
    risk({
      id: "risk_traffic",
      projectId: "prj_keel",
      title: "December campaign traffic plan is still a sketch",
      summary: "The December campaign still has no traffic plan. The sketch assumes last year's peak, and the edge cache budget is already spoken for.",
      category: "schedule",
      probability: 4,
      impact: 3,
      status: "emerging",
      owner: "Mateo Cruz",
      reviewIn: 6,
      openedDays: 3,
      updatedDays: 3,
      triggers: [["Campaign traffic exceeds the sketch", "Sustained load above last year's peak"]],
      mitigations: [
        ["Write a one page traffic plan with a cache ceiling", "Mateo Cruz", "small", "proposed"],
        ["Agree with the client what is allowed to degrade", "Amira Solano", "small", "proposed"],
      ],
      signals: [["upd_keel_traffic", "The December campaign needs a traffic plan.", 3]],
      history: [[3, 4, 3, "emerging"]],
    }),
    risk({
      id: "risk_consent",
      projectId: "prj_brightpath",
      title: "Guardian consent copy is unfinished",
      summary: "Guardian consent language is still with legal. The parent invite cannot ship until the wording is approved.",
      category: "compliance",
      probability: 3,
      impact: 3,
      status: "emerging",
      owner: "Sable Quinn",
      reviewIn: 7,
      openedDays: 2,
      updatedDays: 2,
      triggers: [["Counsel has not returned the wording", "No answer by the review date"]],
      mitigations: [
        ["Pause the parent invite until counsel confirms the wording", "Sable Quinn", "small", "proposed"],
        ["Send counsel the exact sentence that is blocked", "Sable Quinn", "small", "proposed"],
      ],
      signals: [["upd_bright_consent", "Guardian consent language is still with legal.", 2]],
      history: [[2, 3, 3, "emerging"]],
    }),
    risk({
      id: "risk_claims",
      projectId: "prj_solace",
      title: "Claims rules disagree with the policy",
      summary: "Claims rules in the service disagree with the signed policy. Two cases this week paid out on different logic.",
      category: "quality",
      probability: 4,
      impact: 5,
      status: "active",
      owner: "Jonah Hale",
      reviewIn: 3,
      openedDays: 48,
      updatedDays: 6,
      triggers: [["Another case pays on the wrong source", "Any new payout before the rules are aligned"]],
      mitigations: [
        ["Pick one source of truth and freeze the other", "Jonah Hale", "medium", "accepted"],
        ["Replay the two cases with the chosen source", "Owen Briggs", "medium", "proposed"],
      ],
      signals: [["upd_solace_rules", "Claims rules in the service disagree with the policy the client signed.", 20]],
      history: [
        [48, 3, 5, "active"],
        [20, 4, 5, "active"],
      ],
    }),
    risk({
      id: "risk_roster",
      projectId: "prj_northwind",
      title: "Clinic roster export fails each Monday",
      summary: "The Monday roster export failed again. Staff arrived to an empty list and the front desk rebuilt it by hand.",
      category: "technical",
      probability: 4,
      impact: 4,
      status: "active",
      owner: "Priya Raman",
      reviewIn: 4,
      openedDays: 44,
      updatedDays: 7,
      triggers: [["The export fails on another open", "Any empty roster at the door"]],
      mitigations: [
        ["Keep a last known roster the desk can open offline", "Priya Raman", "small", "accepted"],
        ["Fix the Monday job and watch it for two weeks", "Ellis Ward", "medium", "proposed"],
      ],
      signals: [["upd_north_roster", "The Monday roster export from the clinic system failed again.", 12]],
      history: [
        [44, 3, 3, "active"],
        [12, 4, 4, "active"],
      ],
    }),
    risk({
      id: "risk_rates",
      projectId: "prj_vesper",
      title: "Rate plans show two prices",
      summary: "A room can show two prices, and the cheaper one is not always the contracted rate.",
      category: "quality",
      probability: 3,
      impact: 4,
      status: "active",
      owner: "Ellis Ward",
      reviewIn: 6,
      openedDays: 40,
      updatedDays: 9,
      triggers: [["A guest is quoted the wrong rate", "Any booking under the contracted price"]],
      mitigations: [
        ["Hide the duplicate plan until the feed is clean", "Ellis Ward", "small", "proposed"],
        ["Reconcile the feed against the contract", "Helen Cho", "medium", "proposed"],
      ],
      signals: [["upd_vesper_rates", "Rate plans are duplicated in the booking engine.", 16]],
      history: [[40, 3, 4, "active"]],
    }),
    risk({
      id: "risk_icons",
      projectId: "prj_harbor",
      title: "Wayfinding icons fail in daylight",
      summary: "Icons on the glass prototypes fail contrast in daylight. The civic team saw it on the waterfront walk.",
      category: "quality",
      probability: 3,
      impact: 3,
      status: "active",
      owner: "Mateo Cruz",
      reviewIn: 8,
      openedDays: 34,
      updatedDays: 14,
      triggers: [["A prototype still fails contrast outdoors", "Any icon below the agreed contrast"]],
      mitigations: [
        ["Redraw the icon set for glass in daylight", "Mateo Cruz", "medium", "proposed"],
      ],
      signals: [["upd_harbor_icons", "Wayfinding icons on the glass prototypes fail contrast in daylight.", 14]],
      history: [[34, 3, 3, "active"]],
    }),
    risk({
      id: "risk_access",
      projectId: "prj_meridian",
      title: "Accessibility findings are still open",
      summary: "The accessibility audit is parked. October findings are still open, including focus order on the payment sheet.",
      category: "compliance",
      probability: 2,
      impact: 4,
      status: "active",
      owner: "Owen Briggs",
      reviewIn: 9,
      openedDays: 28,
      updatedDays: 18,
      triggers: [["The audit stays parked past the next demo", "Open findings at the 12 Dec demo"]],
      mitigations: [
        ["Fix focus order on the payment sheet before the demo", "Owen Briggs", "medium", "proposed"],
      ],
      signals: [["upd_meridian_a11y", "October findings are still open, including focus order on the payment sheet.", 18]],
      history: [[28, 2, 4, "active"]],
    }),
    risk({
      id: "risk_permit",
      projectId: "prj_harbor",
      title: "Waterfront permit is unsigned",
      summary: "The permit for the waterfront prototypes is still unsigned. Fabrication cannot start until the civic office returns it.",
      category: "stakeholder",
      probability: 3,
      impact: 3,
      status: "active",
      owner: "Mateo Cruz",
      reviewIn: 5,
      openedDays: 24,
      updatedDays: 8,
      triggers: [["The civic office misses the next promised return", "No signature this week"]],
      mitigations: [
        ["Book a decision slot with the civic approver", "Mateo Cruz", "small", "accepted"],
      ],
      signals: [["upd_harbor_permit", "The permit for the waterfront prototypes is still unsigned.", 8]],
      history: [[24, 3, 3, "active"]],
    }),
    risk({
      id: "risk_photo",
      projectId: "prj_keel",
      title: "Hero photography is still unlicensed",
      summary: "Hero photography is still unlicensed. The publisher will not clear the campaign page until there is written permission.",
      category: "compliance",
      probability: 2,
      impact: 3,
      status: "mitigating",
      owner: "Helen Cho",
      reviewIn: 6,
      openedDays: 21,
      updatedDays: 4,
      triggers: [["Permission is still missing at the campaign lock", "No written license two days before lock"]],
      mitigations: [
        ["Swap in a licensed frame if permission slips", "Helen Cho", "small", "accepted"],
        ["Chase the written license with a deadline", "Mateo Cruz", "small", "proposed"],
      ],
      signals: [["upd_keel_photo", "The publisher will not clear the campaign page until there is written permission.", 10]],
      history: [
        [21, 3, 3, "active"],
        [4, 2, 3, "mitigating"],
      ],
    }),
    risk({
      id: "risk_tone",
      projectId: "prj_vesper",
      title: "Loyalty copy sounds like two brands",
      summary: "The tone in the app and the tone in the receipt do not match. Nobody owns the pass.",
      category: "scope",
      probability: 2,
      impact: 2,
      status: "active",
      owner: "Ellis Ward",
      reviewIn: -1,
      openedDays: 18,
      updatedDays: 9,
      triggers: [["A guest sees both tones in one stay", "Any receipt that still uses the old voice"]],
      mitigations: [
        ["Pick one voice and update the receipt template", "Ellis Ward", "small", "proposed"],
      ],
      signals: [["upd_vesper_tone", "The tone in the app and the tone in the receipt do not match.", 9]],
      history: [[18, 2, 2, "active"]],
    }),
    risk({
      id: "risk_passwords",
      projectId: "prj_solace",
      title: "Test environment access was rotated",
      summary: "Shared passwords on the test environment were rotated and the old ones revoked.",
      category: "technical",
      probability: 1,
      impact: 2,
      status: "mitigated",
      owner: "Helen Cho",
      reviewIn: 20,
      openedDays: 36,
      updatedDays: 16,
      triggers: [["A shared password appears again", "Any shared login after the rotation"]],
      mitigations: [
        ["Rotate the shared passwords and confirm each login", "Helen Cho", "small", "done"],
      ],
      signals: [["upd_solace_access", "Shared passwords on the test environment were rotated.", 16]],
      history: [
        [36, 3, 3, "active"],
        [16, 1, 2, "mitigated"],
      ],
    }),
    risk({
      id: "risk_font",
      projectId: "prj_northwind",
      title: "Font license is in place",
      summary: "The font license landed and the portal no longer depends on a trial file.",
      category: "compliance",
      probability: 1,
      impact: 2,
      status: "mitigated",
      owner: "Priya Raman",
      reviewIn: 30,
      openedDays: 40,
      updatedDays: 15,
      triggers: [["The trial file is referenced again", "Any build that calls the trial font"]],
      mitigations: [["Buy the license and remove the trial file", "Priya Raman", "small", "done"]],
      signals: [["upd_north_font", "The font license landed.", 15]],
      history: [
        [40, 2, 3, "active"],
        [15, 1, 2, "mitigated"],
      ],
    }),
    risk({
      id: "risk_tiles",
      projectId: "prj_harbor",
      title: "Map tile quota was raised",
      summary: "The map provider raised the tile quota. Prototype screens no longer go blank after a long walk.",
      category: "technical",
      probability: 1,
      impact: 2,
      status: "mitigated",
      owner: "Mateo Cruz",
      reviewIn: 30,
      openedDays: 30,
      updatedDays: 15,
      triggers: [["Usage nears the new ceiling", "80 percent of the raised quota"]],
      mitigations: [["Confirm the new quota in writing", "Mateo Cruz", "small", "done"]],
      signals: [["upd_harbor_tiles", "The map provider raised the tile quota.", 15]],
      history: [
        [30, 3, 3, "active"],
        [15, 1, 2, "mitigated"],
      ],
    }),
    risk({
      id: "risk_browser",
      projectId: "prj_brightpath",
      title: "Legacy browser support was dropped",
      summary: "The school accepted that the old browser will not be supported. The residual is a few lab machines.",
      category: "scope",
      probability: 2,
      impact: 2,
      status: "accepted",
      owner: "Sable Quinn",
      reviewIn: 14,
      openedDays: 50,
      updatedDays: 20,
      triggers: [["A required lab machine cannot sign in", "More than one classroom blocked"]],
      mitigations: [["Document the dropped browser and tell the schools", "Sable Quinn", "small", "done"]],
      signals: [["upd_bright_browser", "The school accepted that the old browser will not be supported.", 20]],
      history: [
        [50, 3, 3, "active"],
        [20, 2, 2, "accepted"],
      ],
    }),
  ].map((item) => materialize(item, now));

  const drafts: Draft[] = [
    {
      id: "draft_sandbox_slack",
      riskId: "risk_sandbox",
      channel: "slack",
      to: "#risks",
      subject: "Risk review: Vendor sandbox still closed",
      body: "Jonah Hale, the payments sandbox has missed three promised dates. Severity is critical. Please confirm a checkpoint before the 12 Dec demo. This draft has not been sent.",
      status: "draft",
      note: "Waiting for a person to approve.",
      createdAt: daysAgo(now, 1),
    },
    {
      id: "draft_claims_email",
      riskId: "risk_claims",
      channel: "email",
      to: "jonah.hale@marlow.example",
      subject: "Risk review: Claims rules disagree with the policy",
      body: "Jonah, two claims paid out on different logic this week. The draft asks you to pick one source of truth. It was approved in the register and was not sent, because mail is not connected in this demo.",
      status: "approved",
      note: "Approved. Nothing was sent because the channel is not connected.",
      createdAt: daysAgo(now, 3),
    },
  ];

  const outbox: MakeOutboxItem[] = [
    {
      id: "make_seed_queued",
      createdAt: daysAgo(now, 1),
      status: "queued",
      event: "risk.score_changed",
      payload: {
        riskId: "risk_sandbox",
        title: "Vendor sandbox still closed",
        projectId: "prj_meridian",
        project: "Meridian mobile refresh",
        probability: 4,
        impact: 5,
        severity: "critical",
        owner: "Jonah Hale",
        reviewDate: isoDate(addUtcDays(now, 4)),
        status: "emerging",
      },
      detail: "Queued for a person to dispatch.",
    },
    {
      id: "make_seed_mock",
      createdAt: daysAgo(now, 6),
      status: "mock",
      event: "risk.created",
      payload: {
        riskId: "risk_claims",
        title: "Claims rules disagree with the policy",
        projectId: "prj_solace",
        project: "Solace claims desk",
        probability: 4,
        impact: 5,
        severity: "critical",
        owner: "Jonah Hale",
        reviewDate: isoDate(addUtcDays(now, 3)),
        status: "active",
      },
      detail: "Recorded in the mock outbox.",
    },
  ];

  const lastRun: RunSummary = {
    id: "run_seed",
    at: daysAgo(now, 1),
    model: "rules",
    usedFallback: false,
    updatesConsidered: 16,
    candidates: 12,
    created: 4,
    merged: 2,
    mitigations: 8,
    openRisks: 12,
  };

  return { projects, updates, risks, drafts, outbox, lastRun };

  function risk(draft: RiskDraft): RiskDraft {
    return draft;
  }

  function note(
    id: string,
    projectId: string,
    source: UpdateSource,
    title: string,
    body: string,
    author: string,
    days: number,
    processed: boolean,
    externalRef?: string,
    ticketKey?: string,
  ): ProjectUpdate & { days: number } {
    return {
      id,
      projectId,
      source,
      title,
      body,
      author,
      happenedAt: "",
      externalRef,
      ticketKey,
      processed,
      days,
    };
  }
}

type RiskDraft = {
  id: string;
  projectId: string;
  title: string;
  summary: string;
  category: Risk["category"];
  probability: Score;
  impact: Score;
  status: RiskStatus;
  owner: string;
  reviewIn: number;
  openedDays: number;
  updatedDays: number;
  triggers: [string, string][];
  mitigations: [string, string, Mitigation["effort"], Mitigation["status"]][];
  signals: [string, string, number][];
  history: [number, Score, Score, RiskStatus][];
};

function materialize(draft: RiskDraft, now: Date): Risk {
  const triggers: Trigger[] = draft.triggers.map(([condition, threshold], index) => ({
    id: `${draft.id}_trg_${index + 1}`,
    condition,
    threshold,
  }));
  const mitigations: Mitigation[] = draft.mitigations.map(([action, owner, effort, status], index) => ({
    id: `${draft.id}_mit_${index + 1}`,
    action,
    owner,
    effort,
    status,
  }));
  const history: HistoryPoint[] = draft.history.map(([days, probability, impact, status]) => ({
    at: daysAgo(now, days),
    probability,
    impact,
    status,
  }));
  return {
    id: draft.id,
    projectId: draft.projectId,
    title: draft.title,
    summary: draft.summary,
    category: draft.category,
    probability: draft.probability,
    impact: draft.impact,
    status: draft.status,
    owner: draft.owner,
    triggers,
    reviewDate: isoDate(addUtcDays(now, draft.reviewIn)),
    openedAt: daysAgo(now, draft.openedDays),
    updatedAt: daysAgo(now, draft.updatedDays),
    mitigations,
    signals: draft.signals.map(([updateId, excerpt, days]) => ({
      updateId,
      excerpt,
      seenAt: daysAgo(now, days),
    })),
    history,
  };
}
