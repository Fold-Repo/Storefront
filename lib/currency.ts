/**
 * The currency a merchant trades in. It is chosen at sign-up (or later in
 * Settings) and stored on the business profile; the dashboard formats every
 * amount with it. Keep this list in step with the backend's
 * helpers/businessCurrency.js.
 */
export const BUSINESS_CURRENCIES = [
    { code: "GBP", label: "British pound", symbol: "£", locale: "en-GB" },
    { code: "NGN", label: "Nigerian naira", symbol: "₦", locale: "en-NG" },
    { code: "USD", label: "US dollar", symbol: "$", locale: "en-US" },
    { code: "EUR", label: "Euro", symbol: "€", locale: "en-IE" },
    { code: "CAD", label: "Canadian dollar", symbol: "CA$", locale: "en-CA" },
    { code: "AUD", label: "Australian dollar", symbol: "A$", locale: "en-AU" },
] as const;

export type BusinessCurrency = (typeof BUSINESS_CURRENCIES)[number]["code"];

export function isBusinessCurrency(value: unknown): value is BusinessCurrency {
    return BUSINESS_CURRENCIES.some((c) => c.code === value);
}

export function currencyInfo(code: string | null | undefined) {
    return BUSINESS_CURRENCIES.find((c) => c.code === code) || null;
}

/** The logged-in merchant's currency, or null for accounts that haven't chosen one yet. */
export function businessCurrencyOf(
    user: { businesses?: { currency?: string | null }[] | null; business?: { currency?: string | null } | null } | null | undefined,
): BusinessCurrency | null {
    const code = user?.businesses?.[0]?.currency ?? user?.business?.currency ?? null;
    return isBusinessCurrency(code) ? code : null;
}

const plain = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatters = new Map<string, Intl.NumberFormat>();

/**
 * Formats an amount in the given currency. With no currency chosen yet the
 * amount is shown as a plain number rather than guessing one.
 */
export function formatMoneyIn(currency: string | null | undefined, value: unknown): string {
    const amount = Number(value) || 0;
    const info = currencyInfo(currency);
    if (!info) return plain.format(amount);
    let formatter = formatters.get(info.code);
    if (!formatter) {
        formatter = new Intl.NumberFormat(info.locale, { style: "currency", currency: info.code });
        formatters.set(info.code, formatter);
    }
    return formatter.format(amount);
}
