import { NextResponse } from "next/server";
import {
  CognitoIdentityClient,
  GetCredentialsForIdentityCommand,
  GetIdCommand,
} from "@aws-sdk/client-cognito-identity";
import { getRegion, getUserPoolId } from "@/lib/cognito";
import { verifyRealSession, verifySession } from "@/lib/dal";
import { canUploadFiles } from "@/lib/roles";

/* Short-lived AWS credentials for the signed-in user's own Cognito group
   role (File Manager or Super Admin). The browser uploads to S3 with them
   directly, so S3 access is decided by IAM, not by this portal. The ID token
   lives in an httpOnly cookie, which is why the exchange happens here. */

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export async function POST() {
  const [real, effective] = await Promise.all([verifyRealSession(), verifySession()]);
  if (!real || !effective) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // Credentials always belong to the real user, never to an impersonated one.
  if (effective.impersonatedBy || !canUploadFiles(real.groups)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const region = getRegion();
    const identityPoolId = required("AWS_COGNITO_IDENTITY_POOL_ID");
    const bucket = required("AWS_UPLOAD_BUCKET_NAME");
    const logins = {
      [`cognito-idp.${region}.amazonaws.com/${getUserPoolId()}`]: real.idToken,
    };

    const identity = new CognitoIdentityClient({ region });
    const { IdentityId } = await identity.send(
      new GetIdCommand({ IdentityPoolId: identityPoolId, Logins: logins }),
    );
    const { Credentials } = await identity.send(
      new GetCredentialsForIdentityCommand({ IdentityId, Logins: logins }),
    );
    if (
      !Credentials?.AccessKeyId ||
      !Credentials.SecretKey ||
      !Credentials.SessionToken
    ) {
      throw new Error("Identity pool returned no credentials");
    }

    return NextResponse.json(
      {
        accessKeyId: Credentials.AccessKeyId,
        secretAccessKey: Credentials.SecretKey,
        sessionToken: Credentials.SessionToken,
        expiration: Credentials.Expiration?.toISOString() ?? null,
        region: process.env.AWS_S3_REGION || region,
        bucket,
        username: real.username,
        sub: real.sub,
        email: real.raw.email ?? null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    const e = err as { name?: string; message?: string };
    console.error("Upload credentials error:", { name: e?.name, message: e?.message });
    return NextResponse.json(
      { error: "Could not get upload credentials" },
      { status: 500 },
    );
  }
}
