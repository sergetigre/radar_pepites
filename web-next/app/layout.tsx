import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import "./globals.css";
import { BarreMobile, Entete } from "@/components/nav/Entete";
import { Mesure } from "@/components/nav/Mesure";
import { Pied } from "@/components/nav/Pied";
import { getLocale } from "@/lib/i18n/getLocale";
import { I18nProvider } from "@/components/i18n/I18nProvider";
import { SITE } from "@/lib/site";
import { getTheme } from "@/lib/theme/getTheme";
import { ThemeProvider } from "@/components/theme/ThemeProvider";

const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
});
const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin", "latin-ext"],
  weight: ["600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "RadarPépites",
  description: "Les meilleurs joueurs de 23 ans et moins de 10 championnats européens : statistiques, Score Pépite, comparaisons et recherche.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0a1536",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [locale, theme] = await Promise.all([getLocale(), getTheme()]);

  return (
    <html
      lang={locale}
      data-theme={theme}
      className={`${barlow.variable} ${barlowCondensed.variable} h-full antialiased`}
    >
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..300,0..1,0"
        />
      </head>
      <body className="min-h-full flex flex-col bg-bg text-text">
        <ThemeProvider theme={theme}>
          <I18nProvider locale={locale}>
            <Entete />
            <main className="flex-1 pb-10">{children}</main>
            {/* pb-24 : place de la barre de navigation fixe sur mobile */}
            <Suspense fallback={<div className="pb-24 md:pb-8" />}>
              <Pied />
            </Suspense>
            <BarreMobile />
          </I18nProvider>
        </ThemeProvider>
        <Mesure />
      </body>
    </html>
  );
}
