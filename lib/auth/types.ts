export type Role = "reader" | "editor" | "admin";

export type PublicAccess = {
  authMode: "demo" | "password";
  persistence: "memory" | "postgres";
  signedIn: boolean;
  role: Role;
  canWrite: boolean;
  canAdmin: boolean;
};
