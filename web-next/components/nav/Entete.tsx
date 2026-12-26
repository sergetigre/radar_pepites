"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/components/i18n/I18nProvider";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { RechercheGlobale } from "@/components/nav/RechercheGlobale";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Icon } from "@/components/ui/Icon";
import { Onglets } from "@/components/ui/Onglets";

// Quatre entrées seulement : joueurs de champ et gardiens partagent les mêmes
// pages, et une fiche joueur s'ouvre depuis une liste ou la recherche.
const LIENS = [
  { href: "/", cle: "discover", icone: "home", actif: ["/", "/equipe", "/clubs", "/club", "/semaine", "/mon-score"] },
  { href: "/recherche", cle: "scout", icone: "search", actif: ["/recherche"] },
  { href: "/comparaison", cle: "compare", icone: "compare_arrows", actif: ["/comparaison", "/comparaison-gk"] },
  { href: "/ma-liste", cle: "list", icone: "star", actif: ["/ma-liste"] },
] as const;

export function Entete() {
  const pathname = usePathname();
  const { t } = useI18n();
  return (
    <header className="bg-header text-white">
      <div className="wrap flex flex-wrap items-center gap-x-6 gap-y-3 py-3">
        <Link href="/" className="font-display text-[1.6rem] font-bold flex items-center gap-2.5">
          <svg aria-hidden width="30" height="30" viewBox="0 0 30 30" className="text-accent" fill="none" stroke="currentColor">
            <circle cx="15" cy="15" r="13" strokeWidth="2" />
            <circle cx="15" cy="15" r="6.5" strokeWidth="1.5" opacity=".7" />
            <path d="M15 15 L25 7" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="20" cy="19" r="2.6" fill="currentColor" stroke="none" />
          </svg>
          RadarPépites
        </Link>
        <Onglets actif={pathname} aria-label={t.nav.main} className="hidden md:flex gap-1 relative">
          {LIENS.map((l) => {
            const actif = (l.actif as readonly string[]).includes(pathname);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={actif ? "page" : undefined}
                className={`onglet appui [--onglet:var(--color-accent)] font-display text-[1.35rem] font-semibold rounded-md px-3 lg:px-4 min-h-[44px] flex items-center ${
                  actif ? "text-on-accent" : "hover:bg-hero"
                }`}
              >
                {t.nav[l.cle]}
              </Link>
            );
          })}
        </Onglets>
        <div className="flex gap-2 ml-auto md:order-last">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
        <div className="basis-full md:basis-0 md:flex-1 md:min-w-[200px]">
          <RechercheGlobale />
        </div>
      </div>
    </header>
  );
}

export function BarreMobile() {
  const pathname = usePathname();
  const { t } = useI18n();
  return (
    <Onglets
      actif={pathname}
      aria-label={t.nav.main}
      className="md:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-4 gap-1 bg-header text-white px-3 pt-2 pb-[max(10px,env(safe-area-inset-bottom))]"
    >
      {LIENS.map((l) => {
        const actif = (l.actif as readonly string[]).includes(pathname);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={actif ? "page" : undefined}
            className={`onglet appui [--onglet:var(--color-accent)] flex flex-col items-center justify-center min-h-[52px] rounded-lg text-sm font-semibold ${
              actif ? "text-on-accent" : ""
            }`}
          >
            <Icon name={l.icone} size={24} />
            {t.nav[l.cle]}
          </Link>
        );
      })}
    </Onglets>
  );
}
