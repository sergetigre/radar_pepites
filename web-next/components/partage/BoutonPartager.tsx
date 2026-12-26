"use client";

import { useState } from "react";
import { useI18n } from "@/components/i18n/I18nProvider";
import { Icon } from "@/components/ui/Icon";

// Partage la page : menu du téléphone s'il existe, sinon copie du lien.
export function BoutonPartager({ titre }: { titre: string }) {
  const { t } = useI18n();
  const [message, setMessage] = useState("");

  async function partager() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: titre, url });
      else {
        await navigator.clipboard.writeText(url);
        setMessage(t.partage.copied);
        setTimeout(() => setMessage(""), 2500);
      }
    } catch (e) {
      // Menu refermé sans choisir : rien à dire.
      if ((e as Error).name !== "AbortError") setMessage(t.recherche.copyError);
    }
  }

  return (
    <button type="button" onClick={partager} className="btn btn-hero">
      <Icon name="share" size={20} />
      <span role="status">{message || t.partage.share}</span>
    </button>
  );
}
