"use client";

import React, { useState } from "react";
import { useToast } from "@/hooks/useToast";
import { EnvelopeIcon, DevicePhoneMobileIcon } from "@heroicons/react/24/outline";
import { PageHeader, Card, CardHeader, DButton, Toggle, Badge } from "@/components/dashboard/ui";

const EMAIL_ITEMS = [
    { id: "order_confirmation", title: "Order confirmations", desc: "Send customers a receipt after they buy." },
    { id: "shipping_updates", title: "Shipping updates", desc: "Tell customers when tracking is added or the status changes." },
    { id: "low_stock_alerts", title: "Low stock alerts", desc: "Email you when a product reaches its alert level." },
    { id: "marketing_emails", title: "Marketing newsletters", desc: "Allow automated promotional emails for new arrivals." },
] as const;

export default function NotificationsSettingsPage() {
    const { showSuccess, showError } = useToast();
    const [saving, setSaving] = useState(false);
    const [settings, setSettings] = useState({
        order_confirmation: true,
        shipping_updates: true,
        low_stock_alerts: false,
        marketing_emails: false,
        sms_notifications: false,
    });

    const handleToggle = (key: keyof typeof settings) => {
        setSettings(prev => ({ ...prev, [key]: !prev[key] }));
    };

    const handleSave = async () => {
        try {
            setSaving(true);
            // Simulate API call
            await new Promise(resolve => setTimeout(resolve, 800));
            showSuccess("Notification preferences saved");
        } catch (error) {
            showError("Failed to save settings");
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
                    <DButton onClick={handleSave} loading={saving}>
                        Save changes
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
                                </div>
                                <Toggle checked={settings[item.id]} onChange={() => handleToggle(item.id)} label={item.title} />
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
