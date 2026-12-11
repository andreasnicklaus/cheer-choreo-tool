interface ResolveInitialLocaleOptions {
  pathname: string;
  isPrerendering: boolean;
  preferredLocale: string | null;
  browserLanguage: string;
  supportedLocales: readonly string[];
  defaultLocale: string | undefined;
}

export function resolveInitialLocale({
  pathname,
  isPrerendering,
  preferredLocale,
  browserLanguage,
  supportedLocales,
  defaultLocale,
}: ResolveInitialLocaleOptions): string {
  if (!defaultLocale) throw new Error("A default locale must be configured");

  const pathLocale = pathname.split("/").filter(Boolean)[0];
  if (pathLocale && supportedLocales.includes(pathLocale)) return pathLocale;

  if (isPrerendering) return defaultLocale;

  if (preferredLocale && supportedLocales.includes(preferredLocale))
    return preferredLocale;

  const browserLocale = browserLanguage.split("-")[0] ?? "";
  return browserLocale && supportedLocales.includes(browserLocale)
    ? browserLocale
    : defaultLocale;
}
