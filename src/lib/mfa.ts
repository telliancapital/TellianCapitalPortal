import "server-only";

import {
  AdminGetUserCommand,
  AdminInitiateAuthCommand,
  AdminSetUserMFAPreferenceCommand,
  AdminUpdateUserAttributesCommand,
  type AttributeType,
  type AuthenticationResultType,
} from "@aws-sdk/client-cognito-identity-provider";
import { cognito, getClientId, getUserPoolId } from "./cognito";

/* ═══════════════════════════════════════════════════════════
   MFA FLAG — intent stored on three standard attributes (the
   custom schema is frozen). Values:
     MFA_ENABLED  — TOTP verified and active (admin or customer)
     MFA_DISABLED — admin switched it off / login-time skip
     MFA_PAUSED   — customer set up TOTP, then disabled it from the
                    dashboard; the verified token is kept so it can
                    be re-enabled without scanning again.
   ═══════════════════════════════════════════════════════════ */

export const MFA_FLAG_ATTRS = ["nickname", "profile", "website"] as const;

export type MfaFlag = "MFA_ENABLED" | "MFA_DISABLED" | "MFA_PAUSED";

export function readMfaFlag(attrs: AttributeType[] | undefined): MfaFlag | null {
  for (const a of attrs ?? []) {
    if (!a.Name || !MFA_FLAG_ATTRS.includes(a.Name as (typeof MFA_FLAG_ATTRS)[number])) continue;
    if (a.Value === "MFA_ENABLED" || a.Value === "MFA_DISABLED" || a.Value === "MFA_PAUSED") {
      return a.Value;
    }
  }
  return null;
}

/** Never throws — the flag is advisory; Cognito's MFA preference is the gate. */
export async function writeMfaFlag(username: string, value: MfaFlag): Promise<void> {
  try {
    await cognito.send(
      new AdminUpdateUserAttributesCommand({
        UserPoolId: getUserPoolId(),
        Username: username,
        UserAttributes: MFA_FLAG_ATTRS.map((Name) => ({ Name, Value: value })),
      }),
    );
  } catch (err) {
    console.warn(`writeMfaFlag(${value}) failed`, { username, err: (err as Error)?.message });
  }
}

/* ═══════════════════════════════════════════════════════════
   MFA_SETUP AT SIGN-IN — decided on the server.

   Cognito answers a correct password with MFA_SETUP when the user has
   no authenticator yet. Whether that user must set one up or may go
   straight in is decided here, never by the browser: callers reach this
   only after Cognito has accepted the password in the same request.
   ═══════════════════════════════════════════════════════════ */

export type MfaSetupOutcome =
  /** MFA is required (or the lookup failed): keep the MFA_SETUP challenge. */
  | { kind: "required" }
  /** MFA is not required: signed in without it. */
  | { kind: "signedIn"; auth: AuthenticationResultType }
  /** A different challenge (e.g. NEW_PASSWORD_REQUIRED) took its place. */
  | { kind: "challenge"; challengeName: string; session?: string };

async function isMfaRequired(username: string): Promise<boolean> {
  try {
    const user = await cognito.send(
      new AdminGetUserCommand({ UserPoolId: getUserPoolId(), Username: username }),
    );
    return (
      readMfaFlag(user.UserAttributes) === "MFA_ENABLED" ||
      (user.UserMFASettingList ?? []).includes("SOFTWARE_TOKEN_MFA") ||
      user.PreferredMfaSetting === "SOFTWARE_TOKEN_MFA"
    );
  } catch (err) {
    // Fail closed: an unreadable user is treated as MFA-required.
    console.error("isMfaRequired: user lookup failed", {
      username,
      err: (err as Error)?.message,
    });
    return true;
  }
}

/**
 * Resolves an MFA_SETUP challenge for a user whose password Cognito has
 * just accepted. Throws what Cognito throws (e.g. NotAuthorizedException).
 */
export async function resolveMfaSetupChallenge(
  username: string,
  password: string,
): Promise<MfaSetupOutcome> {
  if (await isMfaRequired(username)) return { kind: "required" };

  // Not required: clear a stale MFA preference so the admin flow below is
  // not challenged again, then complete the sign-in.
  try {
    await cognito.send(
      new AdminSetUserMFAPreferenceCommand({
        UserPoolId: getUserPoolId(),
        Username: username,
        SoftwareTokenMfaSettings: { Enabled: false, PreferredMfa: false },
      }),
    );
  } catch (err) {
    console.warn("resolveMfaSetupChallenge: MFA preference reset failed", {
      username,
      err: (err as Error)?.message,
    });
  }

  const response = await cognito.send(
    new AdminInitiateAuthCommand({
      UserPoolId: getUserPoolId(),
      ClientId: getClientId(),
      AuthFlow: "ADMIN_USER_PASSWORD_AUTH",
      AuthParameters: { USERNAME: username, PASSWORD: password },
    }),
  );

  if (response.ChallengeName && response.ChallengeName !== "MFA_SETUP") {
    return {
      kind: "challenge",
      challengeName: response.ChallengeName,
      session: response.Session,
    };
  }
  if (response.AuthenticationResult) {
    return { kind: "signedIn", auth: response.AuthenticationResult };
  }
  // The pool itself insists on MFA_SETUP.
  return { kind: "required" };
}
