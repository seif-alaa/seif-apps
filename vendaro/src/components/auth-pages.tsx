import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { signIn, signUp } from "@/lib/actions";
import { CheckField, Field, Form, PasswordField, Submit } from "./form";
import { SavedDrafts } from "./saved-drafts";
import { Shell } from "./shell";

type Portal = "buyer" | "supplier" | "admin";

export function SignInPage({ portal, next }: { portal: Portal; next?: string }) {
  const t = useTranslations("auth");
  const title = { buyer: t("signInTitle"), supplier: t("supplierSignInTitle"), admin: t("adminSignInTitle") }[portal];
  return (
    <Shell footer={portal === "buyer"}>
      <div className="narrow">
        <h1 className="text-h1">{title}</h1>
        {portal !== "admin" && <SavedDrafts />}
        <Form action={signIn} hidden={{ portal, next }}>
          <Field name="email" type="email" dir="ltr" label={t("email")} placeholder={t("emailPlaceholder")} rule="email" autoComplete="username" required />
          <PasswordField />
          <Submit block>{t("signIn")}</Submit>
        </Form>
        <div className="stack" style={{ "--gap": "var(--space-2)" } as React.CSSProperties}>
          <p><Link className="link" href="/forgot-password">{t("forgot")}</Link></p>
          {portal === "buyer" && <p>{t("noAccount")} <Link className="link" href="/sign-up">{t("createOne")}</Link></p>}
          {portal === "buyer" && <p>{t("areSupplier")} <Link className="link" href="/supplier/sign-in">{t("supplierSignInLink")}</Link></p>}
          {portal === "supplier" && <p>{t("newSupplier")} <Link className="link" href="/supplier/sign-up">{t("supplierCreate")}</Link></p>}
          {portal === "supplier" && <p>{t("areBuyer")} <Link className="link" href="/sign-in">{t("buyerSignInLink")}</Link></p>}
        </div>
      </div>
    </Shell>
  );
}

export function SignUpPage({ portal }: { portal: Exclude<Portal, "admin"> }) {
  const t = useTranslations("auth");
  const supplier = portal === "supplier";
  return (
    <Shell footer={!supplier}>
      <div className="narrow">
        <div className="stack">
          <h1 className="text-h1">{supplier ? t("supplierSignUpTitle") : t("signUpTitle")}</h1>
          <p className="is-secondary">{supplier ? t("supplierSignUpBody") : t("signUpBody")}</p>
        </div>
        <SavedDrafts />
        <Form action={signUp} hidden={{ portal }}>
          <Field name="name" label={t("name")} help={t("nameHelp")} rule="name" autoComplete="name" maxLength={80} required />
          <Field name="email" type="email" dir="ltr" label={t("email")} placeholder={t("emailPlaceholder")} help={t("emailHelp")} rule="email" autoComplete="username" required />
          <PasswordField isNew />
          <CheckField name="terms">
            {t.rich("terms", {
              terms: (c) => <Link className="link" href="/terms" target="_blank">{c}</Link>,
              privacy: (c) => <Link className="link" href="/privacy" target="_blank">{c}</Link>,
            })}
          </CheckField>
          <Submit block>{t("signUp")}</Submit>
        </Form>
        <p>{t("haveAccount")} <Link className="link" href={supplier ? "/supplier/sign-in" : "/sign-in"}>{t("signIn")}</Link></p>
      </div>
    </Shell>
  );
}
