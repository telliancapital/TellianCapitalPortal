"use client";

import { PortalLayout } from "@/components/PortalLayout";
import { useI18n } from "@/lib/i18n";
import { C, sans, serif } from "@/lib/tokens";

/* Stub for the File Upload section. The uploader itself is a separate
   ticket; this page only carries the access rules. */
export function UploadPlaceholder() {
  const { t } = useI18n();
  return (
    <PortalLayout variant="admin" sectionLabel={t("portal.nav.fileUpload")}>
      <div className="w-full px-5 pt-8 pb-12 md:px-[clamp(32px,4vw,64px)] md:pt-12 md:pb-16">
        <h1
          className="text-[clamp(28px,8vw,34px)] md:text-[clamp(32px,3vw,40px)]"
          style={{
            fontFamily: serif,
            lineHeight: 1.1,
            color: C.dark,
            letterSpacing: "-0.02em",
            fontWeight: 400,
            margin: 0,
          }}
        >
          <em style={{ fontStyle: "italic", fontWeight: 400 }}>{t("upload.headline")}</em>
        </h1>
        <p style={{ fontFamily: sans, fontSize: 14, color: C.stone, margin: "8px 0 0 0", lineHeight: 1.5 }}>
          {t("upload.placeholder")}
        </p>
      </div>
    </PortalLayout>
  );
}
