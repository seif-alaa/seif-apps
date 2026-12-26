"use client";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { ErrorIcon } from "@/components/icons";
import { Empty } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("errors"), c = useTranslations("common");
  useEffect(() => console.error(error), [error]);
  return (
    <main id="main" className="narrow">
      <Empty level="h1" icon={<ErrorIcon size="lg" />} title={t("pageTitle")} body={t("pageBody")}>
        <button type="button" className="btn btn--secondary" onClick={reset}>{c("tryAgain")}</button>
      </Empty>
    </main>
  );
}
