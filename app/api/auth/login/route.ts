import { clearSessionCookie, issueSession, requestIsSecure, sessionCookie } from "@/lib/auth/token";
import { authConfigured, roleForPassword } from "@/lib/auth/passwords";
import { api } from "@/lib/http/api";
import { jsonError } from "@/lib/http/json";
import { readJson } from "@/lib/http/read";
import { loginBodySchema } from "@/lib/http/schemas";
import { recordAudit } from "@/lib/observe/audit";

export const dynamic = "force-dynamic";

export const POST = api(async (request) => {
  if (!authConfigured()) return jsonError(404, "Sign in is not turned on.");
  const body = await readJson(request, loginBodySchema);
  if (!body.ok) return body.response;
  const role = roleForPassword(body.data.password);
  if (!role) {
    await recordAudit({ action: "auth.denied", detail: "Rejected a sign in." });
    return jsonError(401, "That password does not match.");
  }
  const response = Response.json({ role });
  response.headers.append("set-cookie", sessionCookie(issueSession(role), requestIsSecure(request)));
  await recordAudit({ action: "auth.login", detail: role === "admin" ? "Signed in as admin." : "Signed in as editor." });
  return response;
}, "login");
