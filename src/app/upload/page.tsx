import { redirect } from "next/navigation";
import { verifySession } from "@/lib/dal";
import { canUploadFiles } from "@/lib/roles";
import { UploadPlaceholder } from "./UploadPlaceholder";

/* File Upload — Super Admin and File Manager only. The group check runs on
   the verified token; the proxy redirect in front of it is only a shortcut. */
export default async function UploadPage() {
  const session = await verifySession();
  if (session && !canUploadFiles(session.groups)) redirect("/");
  // Without a valid session the portal shell clears the stale cookie and
  // sends the visitor to the login page.
  return <UploadPlaceholder />;
}
