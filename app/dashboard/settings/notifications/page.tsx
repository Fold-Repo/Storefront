"use client";

import React, { useEffect, useState } from "react";
import { ecommerceApi, NotificationSettings } from "@/services/ecommerceApi";
import { useToast } from "@/hooks/useToast";
import { EnvelopeIcon, DevicePhoneMobileIcon } from "@heroicons/react/24/outline";
import { PageHeader, Card, CardHeader, DButton, Toggle, Badge } from "@/components/dashboard/ui";

const EMAIL_ITEMS = [
    { id: "order_confirmation", title: "Order confirmations", desc: "Email shoppers a receipt when they order from your store. You still get your new-order email." },
    { id: "shipping_updates", title: "Shipping updates", desc: "Email shoppers when their order is marked as shipped." },
    { id: "low_stock_alerts", title: "Low stock alerts", desc: "Email you when a product reaches its alert level.", later: true },
    { id: "marketing_emails", title: "Marketing newsletters", desc: "Allow automated promotional emails for new arrivals.", later: true },
] as const;

type Settings = NotificationSettings;

export default function NotificationsSettingsPage() {
    const { showSuccess, showError } = useToast();
    const [saving, setSaving] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saved, setSaved] = useState<Settings | null>(null);
    const [settings, setSettings] = useState<Settings>({
        order_confirmation: true,
        shipping_updates: true,
        low_stock_alerts: false,
        marketing_emails: false,
    });

    useEffect(() => {
        (async () => {
            try {
                const data = await ecommerceApi.getNotificationSettings();
                if (data) {
                    setSettings(data);
                    setSaved(data);
                }
            } catch (error) {
                console.error("Error loading notification settings:", error);
                showError("Couldn't load your notification settings");
            } finally {
                setLoading(false);
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const dirty = !!saved && (Object.keys(settings) as (keyof Settings)[]).some((k) => settings[k] !== saved[k]);

    const handleToggle = (key: keyof Settings) => {
        setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            const data = await ecommerceApi.updateNotificationSettings(settings);
            setSettings(data);
            setSaved(data);
            showSuccess("Notification settings saved");
        } catch (error) {
            console.error("Error saving notification settings:", error);
            showError("Couldn't save your notification settings");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="max-w-3xl">
            <PageHeader
                title="Notifications"
                description="Choose how you and your customers hear about orders and stock."
                actions={
                    <DButton onClick={handleSave} loading={saving} disabled={loading || !dirty}>
                        {dirty || !saved ? "Save changes" : "Saved"}
                    </DButton>
                }
            />

            <div className="space-y-6">
                <Card>
                    <CardHeader title="Email" description="Messages sent by email." icon={EnvelopeIcon} />
                    <ul className="divide-y divide-zinc-100">
                        {EMAIL_ITEMS.map((item) => (
                            <li key={item.id} className="flex items-center justify-between gap-6 px-5 py-4">
                                <div>
                                    <p className="text-sm font-medium text-zinc-900">{item.title}</p>
                                    <p className="text-sm text-zinc-500">{item.desc}</p>
                                    {"later" in item && item.later && <p className="mt-1 text-xs text-amber-700">We save this choice now; these emails start once the feature launches.</p>}
                                </div>
                                <Toggle checked={settings[item.id]} onChange={() => handleToggle(item.id)} label={item.title} disabled={loading} />
                            </li>
                        ))}
                    </ul>
                </Card>

                <Card>
                    <CardHeader
                        title="SMS and WhatsApp"
                        description="Real-time alerts on your phone."
                        icon={DevicePhoneMobileIcon}
                        actions={<Badge tone="purple">Coming soon</Badge>}
                    />
                    <div className="flex items-center justify-between gap-6 px-5 py-4 opacity-60">
                        <div>
                            <p className="text-sm font-medium text-zinc-900">Sales alerts</p>
                            <p className="text-sm text-zinc-500">Get a message on your phone for every new sale.</p>
                        </div>
                        <Toggle checked={false} onChange={() => {}} disabled label="Sales alerts" />
                    </div>
                </Card>
            </div>
        </div>
    );
}
