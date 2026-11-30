import type { Project, ProjectUpdate } from "@/lib/types";

export function buildPrompt(projects: Project[], updates: ProjectUpdate[]): string {
  const projectLines = projects
    .map((project) => `${project.id} | ${project.name} | lead ${project.lead}`)
    .join("\n");
  const updateLines = updates
    .map(
      (update) =>
        [
          `id: ${update.id}`,
          `projectId: ${update.projectId}`,
          `source: ${update.source}`,
          `author: ${update.author}`,
          `title: ${update.title}`,
          `body: ${update.body}`,
        ].join("\n"),
    )
    .join("\n\n");

  return [
    "You are the risk analyst for a product studio.",
    "Read the project updates and return JSON only.",
    "Shape: {\"risks\": Candidate[] }.",
    "Each candidate has projectId, title, summary, category, probability, impact, triggers, owner, reviewInDays, mitigations, evidenceUpdateIds, confidence.",
    "category is one of schedule, budget, vendor, scope, people, quality, compliance, technical, stakeholder.",
    "probability and impact are integers from 1 to 5.",
    "effort is small, medium, or large.",
    "Use only project ids from the list. Cite evidenceUpdateIds from the updates.",
    "Do not invent a risk the updates do not support. Return an empty risks array when nothing is emerging.",
    "Write every string without hyphen characters.",
    "Fold repeated mentions of the same issue on the same project into one candidate.",
    "",
    "Projects:",
    projectLines,
    "",
    "Updates:",
    updateLines,
  ].join("\n");
}

export const SYSTEM_PROMPT =
  "Return compact JSON only. No markdown. Scores are integers. Never use a hyphen or dash inside a string.";
