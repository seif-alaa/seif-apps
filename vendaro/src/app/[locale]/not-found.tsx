import { useTranslations } from "next-intl";
import { InfoIcon } from "@/components/icons";
import { Empty, Logo } from "@/components/ui";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("errors"), c = useTranslations("common");
  return (
    <>
      <header className="header"><div className="page"><Logo /></div></header>
      <main id="main" className="narrow">
        <Empty level="h1" icon={<InfoIcon size="lg" />} title={t("notFoundTitle")} body={t("notFoundBody")}>
          <Link className="btn btn--secondary" href="/">{c("goHome")}</Link>
        </Empty>
      </main>
    </>
  );
}
