import { useTranslations } from "next-intl";
export default function Loading() {
  const t = useTranslations("common");
  return (
    <main id="main" className="narrow" aria-busy="true">
      <span className="sr-only" role="status">{t("loading")}</span>
      <span className="skeleton" style={{ height: 40, width: "60%" }} />
      <span className="skeleton" style={{ height: 44 }} />
      <span className="skeleton" style={{ height: 44 }} />
      <span className="skeleton" style={{ height: 44, width: "40%" }} />
    </main>
  );
}
