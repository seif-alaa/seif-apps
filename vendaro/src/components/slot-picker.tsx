"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { bookInterview } from "@/lib/supplier-actions";
import { Form, Submit } from "./form";

type Day = { day: string; title: string; slots: { id: string; time: string; method: string }[] };
export function SlotPicker({ days }: { days: Day[] }) {
  const t = useTranslations("interview");
  const [chosen, setChosen] = useState<string>();
  return (
    <Form action={bookInterview} hidden={{ slot: chosen }}>
      {days.map((d) => (
        <fieldset key={d.day} className="group">
          <legend className="text-label">{d.title}</legend>
          <div className="row">
            {d.slots.map((s) => (
              <button key={s.id} type="button" className="chip" aria-pressed={chosen === s.id} onClick={() => setChosen(s.id)}>
                <span className="num" dir="ltr">{s.time}</span>{s.method}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <Submit disabled={!chosen}>{t("book")}</Submit>
    </Form>
  );
}
