# Known limits

Honest limits of this demo. None of these are dressed up as incidents that happened to a real client.

- The register lives in process memory. A new server, or a cold start on Vercel, loads the seed again. Edits are not a system of record.
- There is no login. Do not put real tokens on a public deploy without adding auth in front of `/api`.
- The rules engine matches keywords. It misses implication, and it can miss a theme whose wording is outside the lists in `lib/analysis/playbooks.ts`. A calm note that says "feedback" or "later" is ignored on purpose, so those words are not treated as "fee" or "late".
- Dedupe is lexical. Two titles that share two distinctive words on the same project are treated as one risk. Paraphrases with no shared words can still open a second row. There are no embeddings.
- When a model is configured, invalid JSON or a failed request falls back to the rules engine for that run. The screen says so. The fallback is not a second opinion from another model.
- Monitoring coverage is field completeness: an owner, at least one trigger, and a review date that is still ahead. It does not know whether anyone held the review.
- The trend is rebuilt from each risk's score history. History before the first recorded point is absent, so the early weeks only show risks that had already been opened in the seed.
- Google Sheets live mode uses an API key and a readable range. It does not use a service account, and it does not write back to the sheet.
- Notion live mode expects the property names Name, Notes, Project, Author, and Date. Other shapes are skipped.
- Ticket live mode reads Jira search results. It does not write status back to Jira. Demo mode does not call Jira at all.
- Slack and Gmail send only after Approve. With no token, approval is recorded and nothing leaves the app. There is no inbox sync.
- Make outbound is queued. It is posted only from Dispatch, or when `MAKE_AUTO_DISPATCH=true`. If `MAKE_INBOUND_SECRET` is unset, the inbound webhook is open. That matches the demo and is unsafe on a public host.
- The n8n workflow and the Make scenario file do not store credentials. `make/scenario.json` is a map of the modules, not a file Make can import as a blueprint.
- The in memory store is shared by every visitor to the same server process. Two people clicking Run analysis affect one register.
- Dates in the seed are relative to the server clock. Review dates that were "soon" when the process started become overdue as days pass, which is what the register is for, and it also means a long lived process drifts from the screenshots.
