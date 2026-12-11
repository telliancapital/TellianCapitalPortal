import { NextResponse } from "next/server";
import {
  RespondToAuthChallengeCommand,
  NotAuthorizedException,
  CodeMismatchException,
  InvalidPasswordException,
} from "@aws-sdk/client-cognito-identity-provider";
import { cognito, getClientId } from "@/lib/cognito";
import { assertRoleForMode, isLoginMode, type LoginMode } from "@/lib/loginRole";
import { resolveMfaSetupChallenge } from "@/lib/mfa";
import {
  clearAuthAttempts,
  consumeAuthAttempt,
  tooManyAttemptsResponse,
} from "@/lib/rateLimit";
import { setSessionCookie } from "@/lib/session";
import { recordLogin } from "@/lib/activation";

type ChallengeName = "NEW_PASSWORD_REQUIRED" | "SOFTWARE_TOKEN_MFA";

interface ChallengeBody {
  challengeName?: ChallengeName;
  customerId?: string;
  session?: string;
  newPassword?: string;
  mfaCode?: string;
  mode?: LoginMode;
  email?: string;
}

export async function POST(request: Request) {
  let body: ChallengeBody;
  try {
    body = (await request.json()) as ChallengeBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { challengeName, customerId, session } = body;
  const mode: LoginMode = isLoginMode(body.mode) ? body.mode : "customer";

  if (!challengeName || !customerId || !session) {
    return NextResponse.json(
      { error: "challengeName, customerId, and session are required" },
      { status: 400 },
    );
  }

  const limit = consumeAuthAttempt(request, "challenge", customerId);
  if (!limit.ok) return tooManyAttemptsResponse(limit);

  let challengeResponses: Record<string, string>;

  if (challengeName === "NEW_PASSWORD_REQUIRED") {
    if (!body.newPassword) {
      return NextResponse.json(
        { error: "newPassword is required" },
        { status: 400 },
      );
    }
    challengeResponses = {
      USERNAME: customerId,
      NEW_PASSWORD: body.newPassword,
    };
  } else if (challengeName === "SOFTWARE_TOKEN_MFA") {
    if (!body.mfaCode) {
      return NextResponse.json(
        { error: "mfaCode is required" },
        { status: 400 },
      );
    }
    challengeResponses = {
      USERNAME: customerId,
      SOFTWARE_TOKEN_MFA_CODE: body.mfaCode,
    };
  } else {
    return NextResponse.json(
      { error: `Unsupported challenge: ${challengeName}` },
      { status: 400 },
    );
  }

  try {
    const command = new RespondToAuthChallengeCommand({
      ClientId: getClientId(),
      ChallengeName: challengeName,
      Session: session,
      ChallengeResponses: challengeResponses,
    });

    let response;
    try {
      response = await cognito.send(command);
    } catch (err: any) {
      // If Cognito says email is missing, and we are in customer mode,
      // try injecting the placeholder email.
      if (
        err?.message?.includes("email is missing") &&
        mode === "customer" &&
        challengeName === "NEW_PASSWORD_REQUIRED" &&
        !challengeResponses["userAttributes.email"]
      ) {
        challengeResponses["userAttributes.email"] = `${customerId}@tellian.local`;
        const retryCommand = new RespondToAuthChallengeCommand({
          ClientId: getClientId(),
          ChallengeName: challengeName,
          Session: session,
          ChallengeResponses: challengeResponses,
        });
        response = await cognito.send(retryCommand);
      } else {
        throw err;
      }
    }

    let auth = response.AuthenticationResult;
    let nextChallenge = response.ChallengeName as string | undefined;
    let nextSession = response.Session;

    // A first password was just set and no authenticator exists yet. The
    // server decides whether one must be set up now.
    if (
      nextChallenge === "MFA_SETUP" &&
      challengeName === "NEW_PASSWORD_REQUIRED" &&
      body.newPassword
    ) {
      const outcome = await resolveMfaSetupChallenge(customerId, body.newPassword);
      if (outcome.kind === "signedIn") {
        auth = outcome.auth;
        nextChallenge = undefined;
      } else if (outcome.kind === "challenge") {
        nextChallenge = outcome.challengeName;
        nextSession = outcome.session;
      }
    }

    if (nextChallenge) {
      clearAuthAttempts(request, "challenge", customerId);
      return NextResponse.json({
        status: "CHALLENGE",
        challengeName: nextChallenge,
        session: nextSession,
        customerId,
      });
    }

    if (!auth?.IdToken || !auth.AccessToken) {
      return NextResponse.json(
        { error: "Authentication failed" },
        { status: 401 },
      );
    }

    const role = assertRoleForMode(auth.IdToken, mode);
    if (!role.ok) {
      return NextResponse.json({ error: role.error }, { status: 403 });
    }

    await setSessionCookie({
      idToken: auth.IdToken,
      accessToken: auth.AccessToken,
      expiresAt: Date.now() + (auth.ExpiresIn ?? 3600) * 1000,
    });
    void recordLogin(customerId);
    clearAuthAttempts(request, "challenge", customerId);

    return NextResponse.json({ status: "OK" });
  } catch (err) {
    if (err instanceof CodeMismatchException) {
      return NextResponse.json({ error: "Invalid MFA code" }, { status: 401 });
    }
    if (err instanceof InvalidPasswordException) {
      return NextResponse.json(
        { error: "Password does not meet policy" },
        { status: 400 },
      );
    }
    console.error("Challenge error:", err);
    if (err instanceof NotAuthorizedException) {
      return NextResponse.json(
        { error: "Session expired or invalid" },
        { status: 401 },
      );
    }
    return NextResponse.json(
      { error: "Challenge response failed" },
      { status: 500 },
    );
  }
}
