"use client";

import { useState } from "react";

/** Un texte modifiable, avec un bouton pour le copier. */
export function ACopier({ id, nom, texte, lignes }: { id: string; nom: string; texte: string; lignes: number }) {
  const [valeur, setValeur] = useState(texte);
  const [message, setMessage] = useState("");

  async function copier() {
    try {
      await navigator.clipboard.writeText(valeur);
      setMessage("Copié");
    } catch {
      setMessage("Copie impossible, sélectionne le texte");
    }
    setTimeout(() => setMessage(""), 2500);
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-2">
        <label htmlFor={id} className="font-semibold">{nom}</label>
        <button type="button" onClick={copier} className="btn btn-contour"><span role="status">{message || "Copier"}</span></button>
      </div>
      <textarea id={id} value={valeur} onChange={(e) => setValeur(e.target.value)} rows={lignes} className="champ !h-auto !py-3 leading-relaxed" />
    </div>
  );
}
