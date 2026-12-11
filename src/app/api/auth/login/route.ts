import { NextResponse } from "next/server";
import {
  InitiateAuthCommand,
  NotAuthorizedException,
  UserNotFoundException,
} from "@aws-sdk/client-cognito-identity-provider";
import { cognito, getClientId } from "@/lib/cognito";
import { assertRoleForMode } from "@/lib/loginRole";
import { resolveMfaSetupChallenge } from "@/lib/mfa";
import {
  clearAuthAttempts,
  consumeAuthAttempt,
  tooManyAttemptsResponse,
} from "@/lib/rateLimit";
import { setSessionCookie } from "@/lib/session";
import { recordLogin } from "@/lib/activation";

interface LoginBody {
  customerId?: string;
  password?: string;
}

export async function POST(request: Request) {
  let body: LoginBody;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const customerId = body.customerId?.trim();
  const password = body.password;

  if (!customerId || !password) {
    return NextResponse.json(
      { error: "customerId and password are required" },
      { status: 400 },
    );
  }

  const limit = consumeAuthAttempt(request, "login", customerId);
  if (!limit.ok) return tooManyAttemptsResponse(limit);

  try {
    const command = new InitiateAuthCommand({
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: getClientId(),
      AuthParameters: {
        USERNAME: customerId,
        PASSWORD: password,
      },
    });

    const response = await cognito.send(command);

    let auth = response.AuthenticationResult;
    let challengeName = response.ChallengeName as string | undefined;
    let session = response.Session;

    // The password is correct but no authenticator exists yet. The server
    // decides whether one must be set up now.
    if (challengeName === "MFA_SETUP") {
      const outcome = await resolveMfaSetupChallenge(customerId, password);
      if (outcome.kind === "signedIn") {
        auth = outcome.auth;
        challengeName = undefined;
      } else if (outcome.kind === "challenge") {
        challengeName = outcome.challengeName;
        session = outcome.session;
      }
    }

    if (challengeName) {
      // The password was accepted; only the next step is still open.
      clearAuthAttempts(request, "login", customerId);
      return NextResponse.json({
        status: "CHALLENGE",
        challengeName,
        session,
        customerId,
      });
    }

    if (!auth?.IdToken || !auth.AccessToken) {
      return NextResponse.json(
        { error: "Authentication failed" },
        { status: 401 },
      );
    }

    const role = assertRoleForMode(auth.IdToken, "customer");
    if (!role.ok) {
      return NextResponse.json({ error: role.error }, { status: 403 });
    }

    await setSessionCookie({
      idToken: auth.IdToken,
      accessToken: auth.AccessToken,
      expiresAt: Date.now() + (auth.ExpiresIn ?? 3600) * 1000,
    });
    void recordLogin(customerId);
    clearAuthAttempts(request, "login", customerId);

    return NextResponse.json({ status: "OK" });
  } catch (err) {
    const e = err as { name?: string; message?: string; $metadata?: unknown };
    console.error("Login error:", {
      name: e?.name,
      message: e?.message,
      customerId,
    });
    if (
      err instanceof NotAuthorizedException ||
      err instanceof UserNotFoundException
    ) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 },
      );
    }
    return NextResponse.json(
      { error: "Authentication error" },
      { status: 500 },
    );
  }
}
