import { createI18n } from "vue-i18n";
import de from "../i18n/de.json";
import en from "../i18n/en.json";
import { supportedLocales } from "../i18n/supportedLocales.js";
import { defaultLocale } from "../router/routeSlugs.js";
import { resolveInitialLocale } from "../i18n/resolveInitialLocale";
import { isPrerender } from "../utils/isPrerender";

const messages = { de, en };

const dateTimeFormats = {
  en: {
    time: {
      hour: "numeric",
      minute: "numeric",
    },
    date: {
      year: "numeric",
      month: "numeric",
      day: "numeric",
    },
  },
  de: {
    time: {
      hour: "numeric",
      minute: "numeric",
    },
    date: {
      year: "numeric",
      month: "numeric",
      day: "numeric",
    },
  },
} as const;

if (
  !supportedLocales.every((locale) =>
    new Set(Object.keys(messages)).has(locale)
  )
)
  throw new Error("supportedLocales must match the keys of messages");

const locale = resolveInitialLocale({
  pathname: window.location.pathname,
  isPrerendering: isPrerender(),
  preferredLocale: window.localStorage.getItem("cp-locale"),
  browserLanguage: window.navigator.language,
  supportedLocales,
  defaultLocale,
});

const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: locale,
  fallbackLocale: "en",
  messages,
  datetimeFormats: dateTimeFormats,
  warnHtmlMessage: false,
});

export default i18n;
