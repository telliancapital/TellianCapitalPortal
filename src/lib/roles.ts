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
