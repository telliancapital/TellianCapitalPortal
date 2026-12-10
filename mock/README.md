# Mock API (local frontend work only)

Serves JSON fixtures in place of the real `/api/*` routes, so the client
portal runs without AWS (Cognito, S3). No business logic: categories,
titles and dates are in the fixtures as `/api/documents` returns them.

```bash
npm run mock:api   # mock on http://localhost:4400
npm run dev:mock   # portal on http://localhost:3400, /api/* goes to the mock
```

## Customers (password for all: `Demo2026!`)

| Customer ID | Scenario |
|---|---|
| 18395 | Long-term client since 2017, about 60 documents |
| 20411 | New client since 09/2026, 3 own documents |
| 20877 | No own documents yet, only the general ones |

Fixtures: `fixtures/customers.json` (login + `/api/auth/me`),
`fixtures/documents/<customerId>.json` (`/api/documents`), `fixtures/sample.pdf`
(every download). Covered: customer login, profile, documents, download.
Staff login, admin, MFA and upload answer 501.
