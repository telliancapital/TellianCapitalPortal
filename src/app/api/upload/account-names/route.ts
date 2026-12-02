import { NextResponse } from "next/server";
import { AdminGetUserCommand } from "@aws-sdk/client-cognito-identity-provider";
import { cognito, getUserPoolId } from "@/lib/cognito";
import { verifyRealSession, verifySession } from "@/lib/dal";
import { canUploadFiles } from "@/lib/roles";
import { MAX_BATCH_FILES } from "@/lib/uploadBatch";

/* For the account IDs of a personalized batch: which of them have a portal
   user, and that client's name (shown next to the account in the upload
   tables). A client's username is their account (customer) ID. Only for
   users who may upload; nothing else about the user is returned, and only
   for the IDs asked for. */

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
/* Parallel lookups — kept low so a large batch stays inside the request quota. */
const LOOKUP_CONCURRENCY = 10;

/* null: no such user; "": a user without a name. */
async function clientName(accountId: string): Promise<string | null> {
  try {
    const user = await cognito.send(
      new AdminGetUserCommand({ UserPoolId: getUserPoolId(), Username: accountId }),
    );
    const find = (name: string) =>
      user.UserAttributes?.find((a) => a.Name === name)?.Value?.trim() ?? "";
    return [find("custom:firstName"), find("custom:lastName")].filter(Boolean).join(" ");
  } catch (err) {
    if ((err as { name?: string })?.name === "UserNotFoundException") return null;
    throw err;
  }
}

export async function POST(request: Request) {
  const [real, effective] = await Promise.all([verifyRealSession(), verifySession()]);
  if (!real || !effective) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (effective.impersonatedBy || !canUploadFiles(real.groups)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as { accountIds?: unknown } | null;
  const raw = body?.accountIds;
  if (
    !Array.isArray(raw) ||
    raw.length > MAX_BATCH_FILES ||
    !raw.every((id): id is string => typeof id === "string" && ID_RE.test(id))
  ) {
    return NextResponse.json({ error: "Invalid account IDs" }, { status: 400 });
  }
  const ids = [...new Set(raw)];

  try {
    const names: Record<string, string> = {};
    const users: string[] = [];
    let next = 0;
    const worker = async () => {
      while (next < ids.length) {
        const id = ids[next++];
        const name = await clientName(id);
        if (name !== null) users.push(id);
        if (name) names[id] = name;
      }
    };
    await Promise.all(Array.from({ length: LOOKUP_CONCURRENCY }, worker));
    return NextResponse.json({ names, users }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const e = err as { name?: string; message?: string };
    console.error("Account names error:", { name: e?.name, message: e?.message });
    return NextResponse.json({ error: "Could not load client names" }, { status: 500 });
  }
}
