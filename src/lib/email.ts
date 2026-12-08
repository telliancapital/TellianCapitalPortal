import "server-only";

/* ═══════════════════════════════════════════════════════════
   TRANSACTIONAL EMAIL — Brevo (https://developers.brevo.com).
   Env: BREVO_API_KEY, EMAIL_FROM, EMAIL_FROM_NAME. Without an
   API key nothing is sent and the caller gets `not_configured`
   so the admin can hand the link over manually.

   Brevo accepts a send request for an address on its blocklist
   and then drops the email, so the blocklist is checked first:
   such a send is reported as `blocked`, never as sent.
   ═══════════════════════════════════════════════════════════ */

const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
const BREVO_BLOCKLIST_ENDPOINT = "https://api.brevo.com/v3/smtp/blockedContacts";
const BLOCKLIST_PAGE_SIZE = 100; // Brevo's maximum
const BLOCKLIST_MAX_PAGES = 20;
const DEFAULT_FROM = "telliancapital@wondercode.ch";
const DEFAULT_FROM_NAME = "Tellian Capital";

/* Why Brevo refuses to deliver to an address. */
export type EmailBlockReason = "undeliverable" | "opted_out";

export type SendResult =
  | { sent: true }
  | { sent: false; error: "not_configured" | "blocked" | string; blockReason?: EmailBlockReason };

/* Looks the address up in Brevo's blocklist (the list has no filter by
   address, so it is read page by page). Returns null when the address is
   not blocked, and also when the list cannot be read: the send then goes
   ahead as it did before this check existed. */
async function findBlockReason(apiKey: string, email: string): Promise<EmailBlockReason | null> {
  const wanted = email.trim().toLowerCase();
  try {
    for (let page = 0; page < BLOCKLIST_MAX_PAGES; page++) {
      const res = await fetch(
        `${BREVO_BLOCKLIST_ENDPOINT}?limit=${BLOCKLIST_PAGE_SIZE}&offset=${page * BLOCKLIST_PAGE_SIZE}`,
        { headers: { "api-key": apiKey, accept: "application/json" }, cache: "no-store" },
      );
      if (!res.ok) {
        console.error("Brevo blocklist check failed", { status: res.status });
        return null;
      }
      const data = (await res.json()) as {
        contacts?: { email?: string; reason?: { code?: string } }[];
      };
      const contacts = data.contacts ?? [];
      const hit = contacts.find((c) => c.email?.toLowerCase() === wanted);
      // Brevo codes: hardBounce, or one of unsubscribed*, contactFlaggedAsSpam,
      // adminBlocked.
      if (hit) return hit.reason?.code === "hardBounce" ? "undeliverable" : "opted_out";
      if (contacts.length < BLOCKLIST_PAGE_SIZE) return null;
    }
  } catch (err) {
    console.error("Brevo blocklist check error", err);
  }
  return null;
}

interface SendEmailInput {
  to: { email: string; name?: string };
  subject: string;
  html: string;
  text: string;
}

export async function sendEmail(input: SendEmailInput): Promise<SendResult> {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) return { sent: false, error: "not_configured" };

  const sender = {
    email: process.env.EMAIL_FROM || DEFAULT_FROM,
    name: process.env.EMAIL_FROM_NAME || DEFAULT_FROM_NAME,
  };

  const blockReason = await findBlockReason(apiKey, input.to.email);
  if (blockReason) {
    console.warn("Brevo send skipped: recipient is on the blocklist", { blockReason });
    return { sent: false, error: "blocked", blockReason };
  }

  try {
    const res = await fetch(BREVO_ENDPOINT, {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender,
        to: [input.to],
        subject: input.subject,
        htmlContent: input.html,
        textContent: input.text,
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("Brevo send failed", { status: res.status, detail });
      return { sent: false, error: `brevo_${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    console.error("Brevo send error", err);
    return { sent: false, error: (err as Error)?.message || "network_error" };
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

interface ActivationEmailInput {
  to: string;
  name: string;
  link: string;
  ttlHours: number;
  /* Link to request a new activation link once this one has expired. Left
     out when the customer has already used their one request. */
  renewLink?: string;
}

// Whole days read better than "168 Stunden"; anything else stays in hours.
function validityText(ttlHours: number): string {
  return ttlHours >= 48 && ttlHours % 24 === 0
    ? `${ttlHours / 24} Tagen`
    : `${ttlHours} Stunden`;
}

/* Invitation email: the activation link and, unless already used, the link
   to request a new one after expiry. */
export function sendActivationEmail({
  to,
  name,
  link,
  ttlHours,
  renewLink,
}: ActivationEmailInput): Promise<SendResult> {
  const safeName = escapeHtml(name);
  const safeLink = escapeHtml(link);
  const safeRenewLink = renewLink ? escapeHtml(renewLink) : null;
  const validity = validityText(ttlHours);
  const subject = "Ihr Zugang zum Tellian Capital Kundenportal / Your Tellian Capital portal access";

  const text = [
    `Guten Tag ${name}`,
    "",
    "Ihr persönlicher Zugang zum Tellian Capital Kundenportal wurde erfolgreich eingerichtet.",
    "",
    "Tellian Capital ist der neue Name der bisherigen Dr. Blumer & Partner Vermögensverwaltung Zürich AG. Mit unserem neuen Auftritt steht Ihnen auch ein neues Kundenportal zur Verfügung.",
    "",
    "Um Ihren Zugang zu aktivieren, legen Sie bitte über den folgenden Link Ihr persönliches Passwort fest:",
    "",
    link,
    "",
    `Bitte beachten Sie, dass der Aktivierungslink aus Sicherheitsgründen nur einmal verwendet werden kann und nach ${validity} abläuft.`,
    "",
    ...(renewLink
      ? [
          "Sollte der Link bereits abgelaufen sein, können Sie über den folgenden Link einmalig einen neuen Aktivierungslink anfordern:",
          "",
          renewLink,
          "",
        ]
      : []),
    "Falls Sie Fragen haben oder bei der Aktivierung Schwierigkeiten auftreten, stehen wir Ihnen gerne zur Verfügung. Sie können sich selbstverständlich auch direkt telefonisch an Ihren persönlichen Kundenberater wenden.",
    "",
    "Freundliche Grüsse",
    "Tellian Capital AG",
  ].join("\n");

  const html = `<!doctype html>
<html lang="de">
  <body style="margin:0;padding:0;background:#F4F4F0;font-family:Inter,Helvetica,Arial,sans-serif;color:#191718;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F4F4F0;">
      <tr><td align="center" style="padding:40px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#FFFFFF;border:1px solid #D8D5CF;">
          <tr><td style="padding:40px 40px 8px;">
            <div style="font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#8A857C;">Kundenportal</div>
            <div style="width:28px;height:2px;background:#191718;margin:16px 0 20px;"></div>
            <h1 style="font-family:Lustria,Georgia,serif;font-weight:400;font-style:italic;font-size:28px;line-height:1.1;margin:0;">Willkommen bei Tellian Capital.</h1>
          </td></tr>
          <tr><td style="padding:16px 40px 0;font-size:15px;line-height:1.6;">
            <p style="margin:0 0 12px;">Guten Tag ${safeName}</p>
            <p style="margin:0 0 12px;">Ihr persönlicher Zugang zum Tellian Capital Kundenportal wurde erfolgreich eingerichtet.</p>
            <p style="margin:0 0 12px;">Tellian Capital ist der neue Name der bisherigen Dr.&nbsp;Blumer &amp; Partner Vermögensverwaltung Zürich AG. Mit unserem neuen Auftritt steht Ihnen auch ein neues Kundenportal zur Verfügung.</p>
            <p style="margin:0 0 12px;">Um Ihren Zugang zu aktivieren, legen Sie bitte über den folgenden Link Ihr persönliches Passwort fest:</p>
          </td></tr>
          <tr><td style="padding:12px 40px 8px;">
            <a href="${safeLink}" style="display:inline-block;background:#281F33;color:#F4F4F0;text-decoration:none;font-size:12px;font-weight:600;letter-spacing:0.18em;text-transform:uppercase;padding:16px 32px;">Zugang aktivieren →</a>
          </td></tr>
          <tr><td style="padding:16px 40px 0;font-size:15px;line-height:1.6;">
            <p style="margin:0 0 12px;">Bitte beachten Sie, dass der Aktivierungslink aus Sicherheitsgründen nur einmal verwendet werden kann und nach ${validity} abläuft.</p>
          </td></tr>
          <tr><td style="padding:0 40px 24px;font-size:13px;line-height:1.6;color:#68635A;">
            <p style="margin:0;">Sollte die Schaltfläche nicht funktionieren, können Sie den folgenden Link kopieren und direkt in Ihrem Browser öffnen:</p>
            <p style="margin:8px 0 0;word-break:break-all;"><a href="${safeLink}" style="color:#281F33;">${safeLink}</a></p>
          </td></tr>${
            safeRenewLink
              ? `
          <tr><td style="padding:0 40px 24px;font-size:13px;line-height:1.6;color:#68635A;">
            <p style="margin:0;">Sollte der Link bereits abgelaufen sein, können Sie einmalig einen neuen Aktivierungslink anfordern:</p>
            <p style="margin:8px 0 0;"><a href="${safeRenewLink}" style="color:#281F33;">Neuen Aktivierungslink anfordern</a></p>
          </td></tr>`
              : ""
          }
          <tr><td style="padding:0 40px;"><div style="height:1px;background:#D8D5CF;"></div></td></tr>
          <tr><td style="padding:24px 40px 0;font-size:15px;line-height:1.6;">
            <p style="margin:0 0 12px;">Falls Sie Fragen haben oder bei der Aktivierung Schwierigkeiten auftreten, stehen wir Ihnen gerne zur Verfügung. Sie können sich selbstverständlich auch direkt telefonisch an Ihren persönlichen Kundenberater wenden.</p>
            <p style="margin:0;">Freundliche Grüsse<br />Tellian Capital AG</p>
          </td></tr>
          <tr><td style="padding:24px 40px 40px;font-size:9px;letter-spacing:0.18em;text-transform:uppercase;color:#8A857C;">Tellian Capital AG · FINMA-lizenziert · Zürich</td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;

  return sendEmail({ to: { email: to, name }, subject, html, text });
}

/* New activation link email: sent when the customer requested a new link
   after the first one expired. Its own template, with the activation link
   only; a further link cannot be requested. */
export function sendRenewedActivationEmail({
  to,
  name,
  link,
  ttlHours,
}: Omit<ActivationEmailInput, "renewLink">): Promise<SendResult> {
  const safeName = escapeHtml(name);
  const safeLink = escapeHtml(link);
  const validity = validityText(ttlHours);
  const subject =
    "Ihr neuer Aktivierungslink für das Tellian Capital Kundenportal / Your new Tellian Capital activation link";

  const text = [
    `Guten Tag ${name}`,
    "",
    "Sie haben einen neuen Aktivierungslink für das Tellian Capital Kundenportal angefordert.",
    "",
    "Um Ihren Zugang zu aktivieren, legen Sie bitte über den folgenden Link Ihr persönliches Passwort fest:",
    "",
    link,
    "",
    `Bitte beachten Sie, dass der Aktivierungslink aus Sicherheitsgründen nur einmal verwendet werden kann und nach ${validity} abläuft. Sollte auch dieser Link ablaufen, wenden Sie sich bitte an Ihren persönlichen Kundenberater.`,
    "",
    "Falls Sie Fragen haben oder bei der Aktivierung Schwierigkeiten auftreten, stehen wir Ihnen gerne zur Verfügung.",
    "",
    "Freundliche Grüsse",
    "Tellian Capital AG",
  ].join("\n");

  const html = `<!doctype html>
<html lang="de">
  <body style="margin:0;padding:0;background:#F4F4F0;font-family:Inter,Helvetica,Arial,sans-serif;color:#191718;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F4F4F0;">
      <tr><td align="center" style="padding:40px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#FFFFFF;border:1px solid #D8D5CF;">
          <tr><td style="padding:40px 40px 8px;">
            <div style="font-size:10px;letter-spacing:0.22em;text-transform:uppercase;color:#8A857C;">Kundenportal</div>
            <div style="width:28px;height:2px;background:#191718;margin:16px 0 20px;"></div>
            <h1 style="font-family:Lustria,Georgia,serif;font-weight:400;font-style:italic;font-size:28px;line-height:1.1;margin:0;">Ihr neuer Aktivierungslink.</h1>
          </td></tr>
          <tr><td style="padding:16px 40px 0;font-size:15px;line-height:1.6;">
            <p style="margin:0 0 12px;">Guten Tag ${safeName}</p>
            <p style="margin:0 0 12px;">Sie haben einen neuen Aktivierungslink für das Tellian Capital Kundenportal angefordert.</p>
            <p style="margin:0 0 12px;">Um Ihren Zugang zu aktivieren, legen Sie bitte über den folgenden Link Ihr persönliches Passwort fest:</p>
          </td></tr>
          <tr><td style="padding:12px 40px 8px;">
            <a href="${safeLink}" style="display:inline-block;background:#281F33;color:#F4F4F0;text-decoration:none;font-size:12px;font-weight:600;letter-spacing:0.18em;text-transform:uppercase;padding:16px 32px;">Zugang aktivieren →</a>
          </td></tr>
          <tr><td style="padding:16px 40px 0;font-size:15px;line-height:1.6;">
            <p style="margin:0 0 12px;">Bitte beachten Sie, dass der Aktivierungslink aus Sicherheitsgründen nur einmal verwendet werden kann und nach ${validity} abläuft. Sollte auch dieser Link ablaufen, wenden Sie sich bitte an Ihren persönlichen Kundenberater.</p>
          </td></tr>
          <tr><td style="padding:0 40px 24px;font-size:13px;line-height:1.6;color:#68635A;">
            <p style="margin:0;">Sollte die Schaltfläche nicht funktionieren, können Sie den folgenden Link kopieren und direkt in Ihrem Browser öffnen:</p>
            <p style="margin:8px 0 0;word-break:break-all;"><a href="${safeLink}" style="color:#281F33;">${safeLink}</a></p>
          </td></tr>
          <tr><td style="padding:0 40px;"><div style="height:1px;background:#D8D5CF;"></div></td></tr>
          <tr><td style="padding:24px 40px 0;font-size:15px;line-height:1.6;">
            <p style="margin:0 0 12px;">Falls Sie Fragen haben oder bei der Aktivierung Schwierigkeiten auftreten, stehen wir Ihnen gerne zur Verfügung.</p>
            <p style="margin:0;">Freundliche Grüsse<br />Tellian Capital AG</p>
          </td></tr>
          <tr><td style="padding:24px 40px 40px;font-size:9px;letter-spacing:0.18em;text-transform:uppercase;color:#8A857C;">Tellian Capital AG · FINMA-lizenziert · Zürich</td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;

  return sendEmail({ to: { email: to, name }, subject, html, text });
}
