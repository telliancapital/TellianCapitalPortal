import { NextResponse, type NextRequest } from "next/server";
import { UPLOAD_PATH, canUploadFiles, isFileManagerOnly } from "@/lib/roles";

const SESSION_COOKIE = "tellian_session";

const PUBLIC_PATHS = ["/login"];
/* Reachable with or without a session: the activation flow signs the
   customer in halfway through (password step) and must keep rendering. */
const OPEN_PATHS = ["/activate"];

function matches(paths: string[], pathname: string): boolean {
  return paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function isPublic(pathname: string): boolean {
  return matches(PUBLIC_PATHS, pathname);
}

/* Groups from the session's ID token, read without verifying the signature.
   Good enough to pick a redirect; pages and API routes verify the token
   before returning anything. An expired token counts as no groups, so a
   stale session falls through to the normal sign-in handling. */
function readSessionGroups(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const { idToken } = JSON.parse(raw) as { idToken?: string };
    const payload = idToken?.split(".")[1];
    if (!payload) return [];
    const claims = JSON.parse(
      atob(payload.replace(/-/g, "+").replace(/_/g, "/")),
    ) as { "cognito:groups"?: unknown; exp?: unknown };
    if (typeof claims.exp !== "number" || claims.exp * 1000 <= Date.now()) {
      return [];
    }
    const groups = claims["cognito:groups"];
    return Array.isArray(groups)
      ? groups.filter((g): g is string => typeof g === "string")
      : [];
  } catch {
    return [];
  }
}

function redirectTo(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  return NextResponse.redirect(url);
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const rawSession = request.cookies.get(SESSION_COOKIE)?.value;
  const hasSession = Boolean(rawSession);
  const groups = readSessionGroups(rawSession);
  const isUploadPath = matches([UPLOAD_PATH], pathname);

  // File Manager: File Upload only, every other route is blocked.
  if (isFileManagerOnly(groups) && !isUploadPath) {
    return redirectTo(request, UPLOAD_PATH);
  }
  // File Upload: Super Admin and File Manager only.
  if (hasSession && isUploadPath && !canUploadFiles(groups)) {
    return redirectTo(request, "/");
  }

  if (matches(OPEN_PATHS, pathname)) return NextResponse.next();

  if (!hasSession && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (hasSession && isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
