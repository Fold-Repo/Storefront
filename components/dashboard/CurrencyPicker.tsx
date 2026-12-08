"use client";

import React, { useState } from "react";
import { BanknotesIcon } from "@heroicons/react/24/outline";
import { useAuth } from "@/contexts/AuthContext";
import { ecommerceApi } from "@/services/ecommerceApi";
import { useToast } from "@/hooks/useToast";
import { BUSINESS_CURRENCIES, businessCurrencyOf } from "@/lib/currency";
import { DButton, inputClass } from "./ui";

/** Saves the business currency and updates the logged-in user so every amount re-renders in it. */
export function useSaveBusinessCurrency() {
    const { user, setUser } = useAuth();
    const { showSuccess, showError } = useToast();
    const [saving, setSaving] = useState(false);

    const save = async (currency: string) => {
        if (!user) return false;
        setSaving(true);
        try {
            await ecommerceApi.updateBusinessCurrency(currency);
            const businesses = user.businesses?.length
                ? user.businesses.map((b, i) => (i === 0 ? { ...b, currency } : b))
                : user.businesses;
            setUser({ ...user, businesses, business: user.business ? { ...user.business, currency } : user.business });
            showSuccess(`Amounts now show in ${currency}`);
            return true;
        } catch (error) {
            const message = (error as { response?: { data?: { error?: string } } })?.response?.data?.error;
            showError(message || "Couldn't save your currency");
            return false;
        } finally {
            setSaving(false);
        }
    };

    return { save, saving };
}

export const CurrencySelect: React.FC<{ value: string; onChange: (code: string) => void; disabled?: boolean; id?: string }> = ({ value, onChange, disabled, id }) => (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} className={inputClass}>
        <option value="">Choose a currency</option>
        {BUSINESS_CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
                {c.label} ({c.code} {c.symbol})
            </option>
        ))}
    </select>
);

/**
 * Asks merchants who signed up before currencies existed (or through Google,
 * which skips the business step) to choose one. Hidden once they have.
 */
export const CurrencyPrompt: React.FC = () => {
    const { user, loading } = useAuth();
    const { save, saving } = useSaveBusinessCurrency();
    const [choice, setChoice] = useState("");

    if (loading || !user?.businesses?.length || businessCurrencyOf(user)) return null;

    return (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 sm:flex-row sm:items-center">
            <BanknotesIcon className="hidden h-5 w-5 shrink-0 text-amber-700 sm:block" />
            <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-amber-900">Which currency does your business trade in?</p>
                <p className="text-sm text-amber-800">Amounts show without a currency until you choose one. You can change it later in Settings.</p>
            </div>
            <div className="flex gap-2 sm:w-80">
                <CurrencySelect value={choice} onChange={setChoice} disabled={saving} />
                <DButton onClick={() => save(choice)} loading={saving} disabled={!choice}>
                    Save
                </DButton>
            </div>
        </div>
    );
};
