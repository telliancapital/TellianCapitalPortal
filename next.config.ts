import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/* The browser talks to AWS directly in two places: file uploads (S3 with
   Cognito Identity credentials) and images served from presigned S3 URLs.
   Everything else is same-origin.

   Inline scripts and styles stay allowed: the app is prerendered where
   possible (a nonce would force every page to render per request) and is
   styled through `style` attributes, which a nonce cannot cover. */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https://*.amazonaws.com",
  "font-src 'self' data:",
  `connect-src 'self' https://*.amazonaws.com${isDev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
];

/* Local frontend work only: with MOCK_API_URL set (npm run dev:mock), every
/api/* call goes to the mock server in mock/ instead of the route
handlers. Unset in every deployed environment. */
const mockApiUrl = process.env.MOCK_API_URL;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  ...(mockApiUrl && {
    async rewrites() {
      return {
        beforeFiles: [{ source: "/api/:path*", destination: `${mockApiUrl}/api/:path*` }],
        afterFiles: [],
        fallback: [],
      };
    },
  }),
};

export default nextConfig;
