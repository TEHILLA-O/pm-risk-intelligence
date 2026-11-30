import { fetchOutbound } from "@/lib/http/outbound";
import type { Draft, Project, Risk } from "@/lib/types";
import { CATEGORY_LABEL, IMPACT_LABELS, PROBABILITY_LABELS, SEVERITY_LABEL } from "@/lib/labels";
import { severityFor } from "@/lib/analysis/score";
import { formatDate, stripHyphens } from "@/lib/format";

export function draftCopy(risk: Risk, project: Project | undefined, channel: Draft["channel"]): { subject: string; body: string; to: string } {
  const severity = SEVERITY_LABEL[severityFor(risk.probability, risk.impact)];
  const projectName = project?.name ?? "the project";
  const subject = stripHyphens(`Risk review: ${risk.title}`);
  const lines = [
    `${risk.owner}, this is a draft for ${projectName}.`,
    "",
    risk.summary,
    "",
    `Severity ${severity}. Probability ${PROBABILITY_LABELS[risk.probability]}. Impact ${IMPACT_LABELS[risk.impact]}.`,
    `Category ${CATEGORY_LABEL[risk.category]}. Review date ${formatDate(risk.reviewDate)}.`,
    "",
    "Triggers:",
    ...risk.triggers.map((trigger) => `${trigger.condition}. Threshold: ${trigger.threshold}.`),
    "",
    "Suggested mitigations:",
    ...risk.mitigations.map((item) => `${item.action} (${item.owner}).`),
    "",
    "Nothing has been sent. A person still needs to approve this draft.",
  ];
  return {
    subject,
    body: stripHyphens(lines.join("\n")),
    to: channel === "slack" ? process.env.SLACK_CHANNEL_ID || "#risks" : project?.lead || risk.owner,
  };
}

export function slackConfigured(): boolean {
  return Boolean(process.env.SLACK_BOT_TOKEN && process.env.SLACK_CHANNEL_ID);
}

export function gmailConfigured(): boolean {
  return Boolean(process.env.GMAIL_ACCESS_TOKEN && process.env.GMAIL_SENDER);
}

export async function sendSlack(text: string): Promise<{ ok: boolean; detail: string }> {
  const token = process.env.SLACK_BOT_TOKEN;
  const channel = process.env.SLACK_CHANNEL_ID;
  if (!token || !channel) return { ok: false, detail: "Slack is not connected." };
  const response = await fetchOutbound(
    "https://slack.com/api/chat.postMessage",
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ channel, text, unfurl_links: false }),
    },
    { timeoutMs: 12_000, retries: 1 },
  );
  const payload = (await response.json()) as { ok?: boolean; error?: string };
  if (!response.ok || !payload.ok) {
    return { ok: false, detail: "Slack refused the message." };
  }
  return { ok: true, detail: "Sent to Slack after approval." };
}

export async function sendEmail(draft: Pick<Draft, "to" | "subject" | "body">): Promise<{ ok: boolean; detail: string }> {
  const token = process.env.GMAIL_ACCESS_TOKEN;
  const sender = process.env.GMAIL_SENDER;
  if (!token || !sender) return { ok: false, detail: "Gmail is not connected." };
  const mime = [
    `From: ${sender}`,
    `To: ${draft.to}`,
    `Subject: ${draft.subject}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "",
    draft.body,
  ].join("\r\n");
  const raw = Buffer.from(mime).toString("base64url");
  const response = await fetchOutbound(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ raw }),
    },
    { timeoutMs: 12_000, retries: 1 },
  );
  if (!response.ok) return { ok: false, detail: "Gmail refused the message." };
  return { ok: true, detail: "Sent with Gmail after approval." };
}
