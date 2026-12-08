"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { TellianLogo } from "@/components/TellianLogo";
import { LanguageToggle } from "@/components/LanguageToggle";
import {
  eyebrowStyle,
  headlineStyle,
  introStyle,
  linkStyle,
  footerStyle,
} from "@/components/LoginForm";
import { useI18n } from "@/lib/i18n";
import { C, sans } from "@/lib/tokens";

/* ═══════════════════════════════════════════════════════════
   REQUEST A NEW ACTIVATION LINK — reached from the second link
   of the invitation email. Asks the server once on load and
   shows the outcome; there is nothing to fill in.
   Layout mirrors ActivationForm.
   ═══════════════════════════════════════════════════════════ */

type Outcome =
  | "sent"
  | "invalid"
  | "completed"
  | "already_requested"
  | "still_valid"
  | "send_failed";

const REFUSALS: readonly Outcome[] = [
  "invalid",
  "completed",
  "already_requested",
  "still_valid",
  "send_failed",
];

/* Whole days read better than "168 hours". */
function validity(ttlHours: number, t: ReturnType<typeof useI18n>["t"]): string {
  return ttlHours >= 48 && ttlHours % 24 === 0
    ? t("admin.ttl.days", { n: ttlHours / 24 })
    : t("admin.ttl.hours", { n: ttlHours });
}

export default function RenewActivationForm({ token }: { token?: string }) {
  const { t } = useI18n();
  const [outcome, setOutcome] = useState<Outcome | "loading">(token ? "loading" : "invalid");
  const [ttlHours, setTtlHours] = useState(168);
  /* The request must go out once only, also when React runs effects twice
     in development. */
  const requested = useRef(false);

  useEffect(() => {
    if (!token || requested.current) return;
    requested.current = true;
    (async () => {
      try {
        const res = await fetch("/api/activate/renew", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = (await res.json().catch(() => ({}))) as { code?: string; ttlHours?: number };
        if (res.ok) {
          if (typeof data.ttlHours === "number") setTtlHours(data.ttlHours);
          setOutcome("sent");
          return;
        }
        const code = REFUSALS.find((c) => c === data.code);
        // An answer without a known code is a server error, not a bad link.
        setOutcome(code ?? (res.status === 404 ? "invalid" : "send_failed"));
      } catch {
        setOutcome("send_failed");
      }
    })();
  }, [token]);

  const headline =
    outcome === "loading" ? t("activate.loading.headline") : t(`activate.renew.${outcome}.headline`);
  const intro =
    outcome === "loading"
      ? null
      : outcome === "sent"
        ? t("activate.renew.sent.body", { validity: validity(ttlHours, t) })
        : t(`activate.renew.${outcome}.body`);

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-screen lg:h-screen" style={{ backgroundColor: C.bg }}>
      <div className="lg:hidden w-full shrink-0 overflow-hidden h-[max(150px,22vh)] md:h-[max(200px,28vh)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- static hero, full-bleed cover */}
        <img src="/login-hero.jpg" alt="" style={{ width: "100%", height: "100%", display: "block", objectFit: "cover", objectPosition: "center 18%" }} />
      </div>
      <div className="hidden lg:block lg:w-1/2 lg:h-screen shrink-0 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element -- static hero, full-bleed cover */}
        <img src="/login-hero.jpg" alt="" style={{ width: "100%", height: "100%", display: "block", objectFit: "cover", objectPosition: "center 42%" }} />
      </div>
      <div className="flex-1 flex flex-col px-6 md:px-[clamp(40px,8vw,80px)] lg:px-[clamp(48px,5vw,96px)] lg:overflow-auto lg:h-screen">
        <div className="flex items-center justify-between shrink-0 py-5 md:py-7">
          <a
            href="https://telliancapital.ch/de"
            style={linkStyle}
            onMouseEnter={(e) => (e.currentTarget.style.color = C.dark)}
            onMouseLeave={(e) => (e.currentTarget.style.color = C.stone)}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
              <path d="M19 12H5M12 19l-7-7 7-7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{t("login.back")}</span>
          </a>
          <LanguageToggle />
        </div>

        <div className="flex-1 flex flex-col justify-start pt-2 md:pt-3" style={{ maxWidth: 420 }} aria-live="polite">
          <TellianLogo className="h-20 md:h-[120px] mb-7 md:mb-10" />
          <span style={eyebrowStyle}>{t("login.eyebrow")}</span>
          <div style={{ width: 28, height: 1.5, backgroundColor: C.dark, marginTop: 16 }} />
          <h1 className="text-[clamp(28px,8vw,36px)] md:text-[clamp(36px,4vw,48px)]" style={headlineStyle}>
            <em style={{ fontStyle: "italic", fontWeight: 400 }}>{headline}</em>
          </h1>
          {intro && <p style={introStyle}>{intro}</p>}

          {outcome === "completed" && (
            <div style={{ marginTop: 28 }}>
              <Link href="/login" style={secondaryLinkStyle}>
                {t("activate.toLogin")} →
              </Link>
            </div>
          )}
        </div>

        <div
          className="flex items-center flex-wrap gap-4 shrink-0 mt-auto pb-5 md:pb-2"
          style={{ paddingTop: 24, borderTop: `1px solid ${C.line}`, justifyContent: "flex-end" }}
        >
          <div className="flex items-center" style={{ gap: 10 }}>
            <div aria-hidden style={{ width: 16, height: 1, backgroundColor: C.line, flexShrink: 0 }} />
            <span style={footerStyle}>{t("login.footer")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const secondaryLinkStyle: React.CSSProperties = {
  fontFamily: sans,
  fontSize: 11,
  fontWeight: 500,
  letterSpacing: "0.16em",
  textTransform: "uppercase",
  color: C.dark,
  textDecoration: "none",
};
