"use client";

import { useActionState } from "react";
import { entrer } from "@/app/suivi/actions";
import { useI18n } from "@/components/i18n/I18nProvider";

export function MotDePasse() {
  const { t } = useI18n();
  const [refuse, action, envoi] = useActionState(entrer, false);
  return (
    <form action={action} className="wrap pt-10 pb-6">
      <h1 className="titre mb-4">{t.suivi.private}</h1>
      <label htmlFor="motdepasse" className="block font-semibold mb-1.5">{t.suivi.password}</label>
      <div className="flex flex-wrap gap-2.5">
        <input
          id="motdepasse"
          name="motdepasse"
          type="password"
          autoComplete="current-password"
          required
          maxLength={200}
          aria-describedby="motdepasse-refus"
          className="champ !w-[320px] max-w-full"
        />
        <button type="submit" disabled={envoi} className="btn btn-accent">{t.suivi.enter}</button>
      </div>
      <p id="motdepasse-refus" role="alert" className="text-danger font-semibold mt-2.5 min-h-[1.5em]">
        {refuse && !envoi ? t.suivi.wrong : ""}
      </p>
    </form>
  );
}
