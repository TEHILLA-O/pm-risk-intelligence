import { PLAYBOOK, RULES } from "@/lib/analysis/playbooks";
import { reviewWindow } from "@/lib/analysis/score";
import { jaccard, keywordHits, sharedCount, tokens } from "@/lib/analysis/text";
import { stripHyphens } from "@/lib/format";
import { asScore, type Candidate, type Project, type ProjectUpdate } from "@/lib/types";

const URGENCY = ["urgent", "blocker"];
const SOFTEN = ["minor", "cosmetic"];

export type Theme = {
  projectId: string;
  title: string;
  summary: string;
  category: string;
};

export function sameTheme(left: Theme, right: Theme): boolean {
  if (left.projectId !== right.projectId) return false;
  if (sharedCount(tokens(left.title), tokens(right.title)) >= 2) return true;
  const similarity = jaccard(tokens(`${left.title} ${left.summary}`), tokens(`${right.title} ${right.summary}`));
  if (similarity >= 0.42) return true;
  if (left.category === right.category && similarity >= 0.3) return true;
  return false;
}

function excerpt(body: string): string {
  const clean = stripHyphens(body);
  if (clean.length <= 220) return clean;
  return `${clean.slice(0, 217).trim()}...`;
}

export function identifyWithRules(updates: ProjectUpdate[], projects: Project[]): Candidate[] {
  const leads = new Map(projects.map((project) => [project.id, project.lead]));
  const candidates: Candidate[] = [];

  for (const update of updates) {
    const text = `${update.title} ${update.body}`;
    const matched = RULES.map((rule) => ({
      rule,
      hits: rule.keywords.reduce((sum, keyword) => sum + keywordHits(text, keyword), 0),
    }))
      .filter((item) => item.hits > 0)
      .sort((a, b) => {
        const byScore = b.rule.probability * b.rule.impact - a.rule.probability * a.rule.impact;
        if (byScore !== 0) return byScore;
        return b.hits - a.hits;
      });

    const item = matched[0];
    if (!item) continue;
    const second = matched[1];
    const topScore = item.rule.probability * item.rule.impact;
    const secondScore = second ? second.rule.probability * second.rule.impact : 0;
    const also =
      second && secondScore >= 10 && topScore - secondScore <= 4
        ? ` A ${second.rule.category} signal is in the same note.`
        : "";

    let probability = item.rule.probability;
    let impact = item.rule.impact;
    if (URGENCY.some((word) => keywordHits(text, word) > 0)) probability += 1;
    if (SOFTEN.some((word) => keywordHits(text, word) > 0)) impact -= 1;
    const p = asScore(probability);
    const i = asScore(impact);
    const play = PLAYBOOK[item.rule.category];
    const owner = leads.get(update.projectId) ?? "Unassigned";
    const title = stripHyphens(update.title.trim().length > 8 ? update.title : item.rule.label);
    candidates.push({
      projectId: update.projectId,
      title,
      summary: stripHyphens(`${item.rule.lead} ${excerpt(update.body)}${also}`),
      category: item.rule.category,
      probability: p,
      impact: i,
      triggers: play.triggers.map((trigger) => ({ ...trigger })),
      owner,
      reviewInDays: reviewWindow(p, i),
      mitigations: play.mitigations.map((action) => ({
        action: action.action,
        owner,
        effort: action.effort,
      })),
      evidenceUpdateIds: [update.id],
      confidence: 0.62,
    });
  }

  return foldBatch(candidates);
}

function foldBatch(candidates: Candidate[]): Candidate[] {
  const folded: Candidate[] = [];
  for (const candidate of candidates) {
    const match = folded.find((item) => sameTheme(item, candidate));
    if (!match) {
      folded.push({
        ...candidate,
        evidenceUpdateIds: [...candidate.evidenceUpdateIds],
        triggers: candidate.triggers.map((trigger) => ({ ...trigger })),
        mitigations: candidate.mitigations.map((item) => ({ ...item })),
      });
      continue;
    }
    for (const id of candidate.evidenceUpdateIds) {
      if (!match.evidenceUpdateIds.includes(id)) match.evidenceUpdateIds.push(id);
    }
    match.probability = asScore(Math.max(match.probability, candidate.probability));
    match.impact = asScore(Math.max(match.impact, candidate.impact));
    match.confidence = Math.max(match.confidence, candidate.confidence);
  }

  for (const item of folded) {
    if (new Set(item.evidenceUpdateIds).size >= 2) {
      item.probability = asScore(item.probability + 1);
      item.reviewInDays = reviewWindow(item.probability, item.impact);
    }
  }
  return folded;
}
