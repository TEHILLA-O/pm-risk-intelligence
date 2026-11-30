import { afterEach, describe, expect, it } from "vitest";
import { issueSession, readSession, sessionCookie } from "@/lib/auth/token";
import { roleForPassword } from "@/lib/auth/passwords";
import { requireAccess, describeAccess } from "@/lib/auth/access";

const keys = ["ADMIN_PASSWORD", "EDITOR_PASSWORD", "AUTH_SECRET", "API_KEY"] as const;
const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of keys) {
    if (previous[key] === undefined) delete process.env[key];
    else process.env[key] = previous[key];
  }
});

describe("passwords", () => {
  it("maps the admin password and the editor password to roles", () => {
    process.env.ADMIN_PASSWORD = "admin-secret";
    process.env.EDITOR_PASSWORD = "editor-secret";
    expect(roleForPassword("admin-secret")).toBe("admin");
    expect(roleForPassword("editor-secret")).toBe("editor");
    expect(roleForPassword("nope")).toBeNull();
  });
});

describe("sessions", () => {
  it("signs a cookie that fails when the payload is edited or expired", () => {
    process.env.AUTH_SECRET = "test-signing-secret";
    const token = issueSession("editor", 1_000);
    expect(readSession(token, 1_000)?.role).toBe("editor");
    expect(readSession(token, 1_000 + 1000 * 60 * 60 * 13)).toBeNull();
    const [body, signature] = token.split(".");
    expect(readSession(`${body.slice(0, -2)}aa.${signature}`, 1_000)).toBeNull();
    expect(sessionCookie(token, true)).toContain("HttpOnly");
    expect(sessionCookie(token, true)).toContain("Secure");
    expect(sessionCookie(token, false)).not.toContain("Secure");
  });
});

describe("write guard", () => {
  it("keeps the public demo read only and lets an admin through", () => {
    delete process.env.ADMIN_PASSWORD;
    delete process.env.EDITOR_PASSWORD;
    delete process.env.API_KEY;
    const demo = describeAccess(null, false);
    expect(requireAccess(demo, "editor")?.status).toBe(403);
    process.env.ADMIN_PASSWORD = "admin-secret";
    const reader = describeAccess(null, false);
    expect(requireAccess(reader, "editor")?.status).toBe(401);
    const admin = describeAccess("admin", false);
    expect(requireAccess(admin, "admin")).toBeNull();
    const editor = describeAccess("editor", false);
    expect(requireAccess(editor, "admin")?.status).toBe(403);
    const machine = describeAccess(null, true);
    expect(requireAccess(machine, "admin")).toBeNull();
  });
});
