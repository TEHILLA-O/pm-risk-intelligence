export function publicOrigin(): string {
  const value = process.env.APP_URL || process.env.APP_BASE_URL || "http://localhost:3000";
  return value.replace(/\/$/, "");
}
