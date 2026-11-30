import { accessFromRequest } from "@/lib/auth/access";
import { clearSessionCookie, requestIsSecure } from "@/lib/auth/token";
import { api } from "@/lib/http/api";
import { recordAudit } from "@/lib/observe/audit";

export const dynamic = "force-dynamic";

export const POST = api(async (request) => {
  const access = await accessFromRequest(request);
  if (access.signedIn) await recordAudit({ action: "auth.logout", detail: "Signed out." });
  const response = Response.json({ ok: true });
  response.headers.append("set-cookie", clearSessionCookie(requestIsSecure(request)));
  return response;
});
