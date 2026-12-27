"use client";

import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/components/i18n/I18nProvider";

/** Trois exemples pour comprendre le site. Fermés une fois, ils ne reviennent plus. */
export function Accueil({ exemples }: { exemples: { titre: string; texte: string; href: string }[] }) {
  const { t } = useI18n();
  const [ferme, setFerme] = useState(false);
  if (ferme) return null;

  function fermer() {
    document.cookie = "accueil=vu; path=/; max-age=31536000; samesite=lax";
    setFerme(true);
  }

  return (
    <section aria-labelledby="accueil" className="border-b border-border bg-card">
      <div className="wrap py-6">
        <div className="flex items-start justify-between gap-4 mb-3">
          <h2 id="accueil" className="titre">{t.accueil.title}</h2>
          <button type="button" onClick={fermer} className="btn btn-contour shrink-0">{t.accueil.close}</button>
        </div>
        <ul className="grid md:grid-cols-3 gap-3">
          {exemples.map((e) => (
            <li key={e.href}>
              <Link href={e.href} className="appui h-full block border border-border rounded-lg bg-bg p-4 hover:border-primary">
                <b className="block text-[1.1rem]">{e.titre}</b>
                <span className="block text-text-muted mt-1">{e.texte}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
