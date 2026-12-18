/* Cognito group names and role rules shared by server, proxy and client.
   Keep this file free of server-only imports. */

export const ROLE_GROUPS = {
  ADMIN: "Admin",
  USER: "User",
  INTERNAL: "InternalEmployee",
  FILE_MANAGER: "FileManager",
} as const;

export const UPLOAD_PATH = "/upload";

/* File Upload is open to Super Admin (the Admin group) and File Manager. */
export function canUploadFiles(groups: readonly string[]): boolean {
  return (
    groups.includes(ROLE_GROUPS.ADMIN) ||
    groups.includes(ROLE_GROUPS.FILE_MANAGER)
  );
}

/* A File Manager may open the File Upload section and nothing else. */
export function isFileManagerOnly(groups: readonly string[]): boolean {
  return (
    groups.includes(ROLE_GROUPS.FILE_MANAGER) &&
    !groups.includes(ROLE_GROUPS.ADMIN)
  );
}

/* Every role except the customer role (User) is limited to staff mailboxes
   of these domains. Enforced on the server wherever a user is given a staff
   role or a staff member's email changes. */
export const STAFF_EMAIL_DOMAINS: readonly string[] = [
  "telliancapital.ch",
  "wondercode.ch",
];

export const STAFF_EMAIL_DOMAIN_ERROR =
  "Staff accounts require a @telliancapital.ch email address.";

export function isStaffEmailAllowed(email: string | undefined | null): boolean {
  const normalized = email?.trim().toLowerCase() ?? "";
  const at = normalized.lastIndexOf("@");
  if (at < 1) return false;
  return STAFF_EMAIL_DOMAINS.includes(normalized.slice(at + 1));
}
