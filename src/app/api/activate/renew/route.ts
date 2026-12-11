import { NextResponse } from "next/server";
import { consumeAuthAttempt, tooManyAttemptsResponse } from "@/lib/rateLimit";
import { AdminListGroupsForUserCommand } from "@aws-sdk/client-cognito-identity-provider";
import { COGNITO_GROUPS, cognito, getUserPoolId } from "@/lib/cognito";
import {
  buildActivationLink,
  clearActivation,
  findRenewalUser,
  getActivationTtlHours,
  issueActivationSecret,
  nowIso,
  updateActivation,
} from "@/lib/activation";
import { sendRenewedActivationEmail } from "@/lib/email";

interface RenewBody {
  token?: string;
}

/* Why a request is not granted; the page maps `code` to copy. */
type RenewErrorCode =
  | "invalid" // unknown link, or one replaced by a newer invitation
  | "completed" // account already activated
  | "already_requested" // the one request has been used
  | "still_valid" // the activation link has not expired yet
  | "send_failed"; // the email could not be sent; the request is not used up

function refuse(code: RenewErrorCode, status: number): NextResponse {
  return NextResponse.json({ error: "No new activation link issued", code }, { status });
}

/**
 * Called by the page behind the "request a new activation link" link of the
 * invitation email. Issues a new link and emails it, once per customer and
 * only after the current link has expired. Success is reported only when
 * the email was sent; if it was not, the previous state is put back so the
 * request can be made again.
 */
export async function POST(request: Request) {
  const limit = consumeAuthAttempt(request, "activate");
  if (!limit.ok) return tooManyAttemptsResponse(limit);

  let body: RenewBody;
  try {
    body = (await request.json()) as RenewBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const user = await findRenewalUser(body.token);
  if (!user) return refuse("invalid", 404);

  try {
    const groupsData = await cognito.send(
      new AdminListGroupsForUserCommand({
        UserPoolId: getUserPoolId(),
        Username: user.username,
      }),
    );
    const groups = groupsData.Groups?.map((g) => g.GroupName) ?? [];
    if (!groups.includes(COGNITO_GROUPS.USER)) return refuse("invalid", 404);
  } catch (err) {
    console.error("Activation renew: group lookup failed", err);
    return refuse("invalid", 404);
  }

  const { state } = user;
  if (state.stage === "completed") return refuse("completed", 409);
  // After the request was used, the link of the old invitation no longer
  // matches the current one; it is still recognised as "already used".
  if (state.renewedAt) return refuse("already_requested", 409);
  if (!user.secretMatches || !user.enabled || !user.email) return refuse("invalid", 404);
  if (state.stage !== "expired") return refuse("still_valid", 409);

  const ttlHours = getActivationTtlHours();
  const { secret, tokenHash, expiresAt } = issueActivationSecret();
  const link = buildActivationLink(user.sub, secret, new URL(request.url).origin);
  const find = (name: string) =>
    user.attributes.find((a) => a.Name === name)?.Value?.trim();
  const name =
    [find("custom:firstName"), find("custom:lastName")].filter(Boolean).join(" ") ||
    user.username;

  try {
    await updateActivation(user.username, {
      tokenHash,
      expiresAt,
      sentAt: nowIso(),
      emailStatus: "NOT_SENT",
    });
  } catch (err) {
    console.error("Activation renew: failed to store the new link", err);
    return refuse("send_failed", 502);
  }

  const result = await sendRenewedActivationEmail({ to: user.email, name, link, ttlHours });
  if (!result.sent) {
    console.error("Activation renew: email not sent", { error: result.error });
    // Put the expired link back, so the request link keeps working.
    await updateActivation(user.username, {
      ...(user.tokenHash ? { tokenHash: user.tokenHash } : {}),
      ...(state.expiresAt ? { expiresAt: state.expiresAt } : {}),
      ...(state.sentAt ? { sentAt: state.sentAt } : {}),
      emailStatus: "FAILED",
    }).catch((err) => console.error("Activation renew: failed to restore the old link", err));
    return refuse("send_failed", 502);
  }

  try {
    await updateActivation(user.username, { renewedAt: nowIso(), emailStatus: "SENT" });
    // Progress on the expired link does not carry over to the new one.
    await clearActivation(user.username, ["openedAt", "verifiedAt"]);
  } catch (err) {
    // The email is out and its link works; only the bookkeeping is behind.
    console.error("Activation renew: failed to record the request", err);
  }

  return NextResponse.json({ status: "OK", ttlHours });
}
