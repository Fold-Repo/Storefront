"use client";

import React, { useState } from "react";
import { BanknotesIcon } from "@heroicons/react/24/outline";
import { PageHeader, Card, CardHeader, DButton, Field, useBusinessCurrency } from "@/components/dashboard/ui";
import { CurrencySelect, useSaveBusinessCurrency } from "@/components/dashboard/CurrencyPicker";

export default function BusinessSettingsPage() {
    const current = useBusinessCurrency();
    const [chosen, setChosen] = useState<string | null>(null);
    const value = chosen ?? current ?? "";
    const { save, saving } = useSaveBusinessCurrency();
    const dirty = !!value && value !== current;

    return (
        <div className="max-w-3xl">
            <PageHeader
                title="Business"
                description="Details that apply across your dashboard."
                actions={
                    <DButton onClick={async () => (await save(value)) && setChosen(null)} loading={saving} disabled={!dirty}>
                        {dirty ? "Save changes" : "Saved"}
                    </DButton>
                }
            />
            <Card>
                <CardHeader title="Currency" description="Prices, orders and reports in your dashboard show in this currency." icon={BanknotesIcon} />
                <div className="px-5 py-4">
                    <Field
                        label="Currency you trade in"
                        hint="Changing it relabels amounts; it does not convert them. Each online store keeps its own checkout currency, set in the store builder."
                    >
                        <CurrencySelect value={value} onChange={setChosen} disabled={saving} />
                    </Field>
                </div>
            </Card>
        </div>
    );
}
