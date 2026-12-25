"use client";

import { useTheme } from "@/components/theme/ThemeProvider";
import { useI18n } from "@/components/i18n/I18nProvider";
import { Icon } from "@/components/ui/Icon";

// Le bouton annonce le thème vers lequel il fait passer.
export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const { t } = useI18n();
  const sombre = theme === "dark";
  const libelle = sombre ? t.theme.light : t.theme.dark;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={libelle}
      title={libelle}
      className="border border-hero-line rounded-md min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer hover:bg-hero"
    >
      <Icon name={sombre ? "light_mode" : "dark_mode"} size={22} />
    </button>
  );
}
