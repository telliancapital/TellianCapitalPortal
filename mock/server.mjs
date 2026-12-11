/* Local mock API for frontend work without AWS (Cognito, S3).
   Serves the JSON fixtures in ./fixtures and nothing else: no business
   logic, no calculations. Categories, titles and dates are in the fixtures
   as the real /api/documents would return them.

   Start:  npm run mock:api            (port 4400, or MOCK_PORT)
   Portal: npm run dev:mock            (rewrites /api/* to this server) */

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const PORT = Number(process.env.MOCK_PORT ?? 4400);
const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const SESSION_COOKIE = "tellian_session";

async function fixture(name) {
  return JSON.parse(await readFile(join(FIXTURES, name), "utf8"));
}

/* The proxy only checks that the cookie exists; the mock keeps the signed-in
   customer's ID in it to pick that customer's fixtures. */
function sessionCustomerId(req) {
  const raw = (req.headers.cookie ?? "")
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  if (!raw) return null;
  try {
    const id = JSON.parse(decodeURIComponent(raw.slice(SESSION_COOKIE.length + 1))).customerId;
    return typeof id === "string" && /^[A-Za-z0-9_-]+$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

async function findCustomer(customerId) {
  const { customers } = await fixture("customers.json");
  return customers.find((c) => c.customerId === customerId) ?? null;
}

function json(res, status, body, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json", ...headers });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  try {
    return JSON.parse(raw || "{}");
  } catch {
    return {};
  }
}

const routes = {
  "POST /api/auth/login": async (req, res) => {
    const body = await readBody(req);
    const customer = await findCustomer(body.customerId?.trim());
    if (!customer || body.password !== customer.password) {
      return json(res, 401, { error: "Kunden-ID oder Passwort falsch (Mock)." });
    }
    const value = encodeURIComponent(JSON.stringify({ mock: true, customerId: customer.customerId }));
    json(res, 200, { status: "OK" }, {
      "Set-Cookie": `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax`,
    });
  },
  "POST /api/auth/logout": async (_req, res) => {
    json(res, 200, { status: "OK" }, {
      "Set-Cookie": `${SESSION_COOKIE}=; Path=/; Max-Age=0`,
    });
  },
  "GET /api/auth/me": async (req, res) => {
    const customer = await findCustomer(sessionCustomerId(req));
    // Like the real route: an unknown session cookie is cleared, so the
    // proxy stops sending the browser from /login back to /.
    if (!customer) {
      return json(res, 401, { authenticated: false }, {
        "Set-Cookie": `${SESSION_COOKIE}=; Path=/; Max-Age=0`,
      });
    }
    json(res, 200, customer.me);
  },
  "GET /api/documents": async (req, res) => {
    const customer = await findCustomer(sessionCustomerId(req));
    if (!customer) return json(res, 401, { error: "Unauthorized" });
    json(res, 200, await fixture(`documents/${customer.customerId}.json`));
  },
  "GET /api/mock-files/sample.pdf": async (_req, res) => {
    res.writeHead(200, { "Content-Type": "application/pdf" });
    res.end(await readFile(join(FIXTURES, "sample.pdf")));
  },
};

createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  const handler = routes[`${req.method} ${path}`];
  try {
    if (handler) return await handler(req, res);
    json(res, 501, { error: `Not available in the mock: ${req.method} ${path}` });
  } catch (err) {
    json(res, 500, { error: String(err) });
  }
}).listen(PORT, () => {
  console.log(`Mock API on http://localhost:${PORT}`);
});
