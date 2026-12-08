"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { loadGeneratedSiteFromFirebase, saveGeneratedSiteToFirebase, GeneratedSite, loadAllUserSites } from "@/services/firebase";
import { useToast } from "@/hooks/useToast";
import { Button } from "@/components/ui";
import { Input } from "@/components/ui/form";
import {
    GlobeAltIcon,
    CheckCircleIcon,
    XCircleIcon,
    ArrowPathIcon,
    ShieldCheckIcon,
    InformationCircleIcon,
    ArrowLeftIcon,
    SparklesIcon,
    PencilIcon,
    DocumentTextIcon,
    ArrowRightIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import Image from "next/image";
import { NAV_CONSTANT } from "@/constants";
import { UserProfileDropdown } from "@/components/nav/UserProfileDropdown";
import { addCustomDomainToNetlify, verifyNetlifyDomainStatus, removeCustomDomainFromNetlify } from "@/services/netlify";
import { getSubdomainWithDomain, getSubdomainUrl, getMainDomain } from "@/utils/domain";
import { SiteSwitcher } from "@/components/dashboard/SiteSwitcher";
import { PageHeader, Card, CardHeader, CardBody, DButton, DLinkButton, Badge, EmptyState, inputClass } from "@/components/dashboard/ui";
import { ArrowTopRightOnSquareIcon, ClipboardDocumentIcon } from "@heroicons/react/24/outline";

const CopyValue: React.FC<{ label: string; value: string }> = ({ label, value }) => {
    const [copied, setCopied] = React.useState(false);
    return (
        <div>
            <p className="mb-1.5 text-xs font-medium text-zinc-500">{label}</p>
            <button
                type="button"
                onClick={() => {
                    navigator.clipboard.writeText(value);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-left font-mono text-sm text-zinc-900 hover:bg-zinc-100"
            >
                <span className="truncate">{value}</span>
                <span className="flex shrink-0 items-center gap-1 font-sans text-xs text-zinc-500">
                    <ClipboardDocumentIcon className="h-4 w-4" />
                    {copied ? "Copied" : "Copy"}
                </span>
            </button>
        </div>
    );
};

export const DomainsPage = () => {
    const router = useRouter();
    const { user, isAuthenticated, loading: authLoading } = useAuth();
    const { showSuccess, showError } = useToast();

    const [allSites, setAllSites] = useState<GeneratedSite[]>([]);
    const [activeSite, setActiveSite] = useState<GeneratedSite | null>(null);
    const [siteData, setSiteData] = useState<GeneratedSite | null>(null);
    const [loading, setLoading] = useState(true);
    const [domainInput, setDomainInput] = useState("");
    const [saving, setSaving] = useState(false);
    const [verifying, setVerifying] = useState(false);
    const [verificationData, setVerificationData] = useState<any>(null);

    // Load site data
    const loadSite = async () => {
        if (!user || !isAuthenticated) return;

        try {
            setLoading(true);
            // Load all sites for the user
            const sites = await loadAllUserSites(user);
            setAllSites(sites);

            // Set the first site as active (or previously selected one)
            if (sites.length > 0) {
                const savedActiveSubdomain = localStorage.getItem('active_storefront');
                const savedSite = savedActiveSubdomain
                    ? sites.find(s => s.subdomain === savedActiveSubdomain)
                    : null;
                const active = savedSite || sites[0];
                setActiveSite(active);
                setSiteData(active);
                if (active.customDomain) {
                    setDomainInput(active.customDomain);
                    // Auto-check status if domain exists
                    checkStatus(active.customDomain);
                }
            } else {
                showError("Please create a storefront first.");
                router.push("/dashboard");
            }
        } catch (error) {
            console.error("Error loading site:", error);
            showError("Failed to load website data");
        } finally {
            setLoading(false);
        }
    };

    // Handle site selection
    const handleSiteSelect = (site: GeneratedSite) => {
        setActiveSite(site);
        setSiteData(site);
        if (site.customDomain) {
            setDomainInput(site.customDomain);
            checkStatus(site.customDomain);
        } else {
            setDomainInput("");
            setVerificationData(null);
        }
        localStorage.setItem('active_storefront', site.subdomain);
    };

    useEffect(() => {
        loadSite();
    }, [user, isAuthenticated]);

    const checkStatus = async (domain: string) => {
        try {
            setVerifying(true);
            const status = await verifyNetlifyDomainStatus(domain);
            setVerificationData(status);

            // Update Firebase if verified status changed
            if (siteData && status.verified && siteData.domainVerification?.status !== 'verified') {
                const updatedSite = {
                    ...siteData,
                    domainVerification: {
                        status: 'verified' as const,
                        lastChecked: new Date(),
                    }
                };
                await saveGeneratedSiteToFirebase(updatedSite, user);
                setSiteData(updatedSite);
            }
        } catch (error) {
            console.error("Error verifying domain:", error);
        } finally {
            setVerifying(false);
        }
    };

    const handleAddDomain = async () => {
        if (!siteData || !user || !domainInput) return;

        // Basic validation
        const domainRegex = /^[a-zA-Z0-9][a-zA-Z0-9-]{1,61}[a-zA-Z0-9](?:\.[a-zA-Z]{2,})+$/;
        if (!domainRegex.test(domainInput)) {
            showError("Please enter a valid domain name (e.g., example.com)");
            return;
        }

        try {
            setSaving(true);

            // 1. Add to Netlify
            await addCustomDomainToNetlify(domainInput);

            // 2. Save to Firebase
            const updatedSite: GeneratedSite = {
                ...siteData,
                customDomain: domainInput,
                domainVerification: {
                    status: 'pending',
                    lastChecked: new Date(),
                }
            };

            await saveGeneratedSiteToFirebase(updatedSite, user);
            setSiteData(updatedSite);

            showSuccess("Domain added successfully! Now configure your DNS.");
            checkStatus(domainInput);
        } catch (error: any) {
            console.error("Error adding domain:", error);
            showError(error.message || "Failed to add domain");
        } finally {
            setSaving(false);
        }
    };


    // ... (previous state loading logic remains same, just replacing the render part)

    const handleRemoveDomain = async () => {
        if (!siteData?.customDomain) return;

        try {
            setSaving(true);
            await removeCustomDomainFromNetlify(siteData.customDomain);

            const updatedSite = {
                ...siteData,
                customDomain: undefined,
                domainVerification: undefined
            };

            await saveGeneratedSiteToFirebase(updatedSite, user);
            setSiteData(updatedSite as GeneratedSite);
            setDomainInput("");
            setVerificationData(null);
            showSuccess("Domain removed successfully");
        } catch (error: any) {
            console.error("Error removing domain:", error);
            showError("Failed to remove domain");
        } finally {
            setSaving(false);
        }
    };

    if (authLoading || loading) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent"></div>
            </div>
        );
    }

    const isVerified = verificationData?.verified || siteData?.domainVerification?.status === 'verified';
    const hasDomain = !!siteData?.customDomain;

    const pages = siteData ? Object.keys(siteData.pages || {}) : [];

    return (
        <div>
            <PageHeader
                title="Domains"
                description="Your store's web address, custom domain and classic editor pages."
                actions={
                    allSites.length > 0 ? (
                        <div className="w-full sm:w-72">
                            <SiteSwitcher
                                sites={allSites}
                                activeSite={activeSite}
                                onSelect={handleSiteSelect}
                                onCreateNew={() => router.push("/dashboard")}
                                canCreate={true}
                                maxSites={10}
                                onUpgrade={() => router.push('/dashboard/settings?tab=billing')}
                            />
                        </div>
                    ) : undefined
                }
            />

            {!siteData ? (
                <Card>
                    <EmptyState
                        icon={GlobeAltIcon}
                        title="No storefront yet"
                        description="Create a storefront first, then you can connect your own domain."
                        action={<DLinkButton href="/dashboard">Go to Home</DLinkButton>}
                    />
                </Card>
            ) : (
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
                <div className="space-y-6 lg:col-span-2">
                    {/* Custom domain */}
                    <Card>
                        <CardHeader
                            title="Custom domain"
                            description="Use your own domain, like mystore.com. SSL is included."
                            icon={ShieldCheckIcon}
                            actions={
                                hasDomain ? (
                                    isVerified ? (
                                        <Badge tone="green" dot>Verified</Badge>
                                    ) : (
                                        <Badge tone="amber" dot>Pending DNS</Badge>
                                    )
                                ) : undefined
                            }
                        />
                        {!hasDomain ? (
                            <CardBody>
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        handleAddDomain();
                                    }}
                                    className="flex flex-col gap-2 sm:flex-row"
                                >
                                    <div className="relative flex-1">
                                        <GlobeAltIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                                        <input
                                            name="domain"
                                            placeholder="yourdomain.com"
                                            value={domainInput}
                                            onChange={(e) => setDomainInput(e.target.value.toLowerCase())}
                                            className={`${inputClass} pl-9`}
                                            aria-label="Domain"
                                        />
                                    </div>
                                    <DButton type="submit" loading={saving}>
                                        Connect domain
                                    </DButton>
                                </form>
                            </CardBody>
                        ) : (
                            <>
                                <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="min-w-0">
                                        <p className="truncate text-lg font-semibold text-zinc-900">{siteData.customDomain}</p>
                                        <p className="text-xs text-zinc-500">
                                            Last checked:{" "}
                                            {siteData.domainVerification?.lastChecked
                                                ? new Date(siteData.domainVerification.lastChecked as any).toLocaleTimeString()
                                                : "never"}
                                        </p>
                                    </div>
                                    <div className="flex gap-2">
                                        <DButton variant="secondary" icon={ArrowPathIcon} loading={verifying} onClick={() => checkStatus(siteData.customDomain!)}>
                                            Check status
                                        </DButton>
                                        <DButton variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={handleRemoveDomain} disabled={saving}>
                                            Remove
                                        </DButton>
                                    </div>
                                </CardBody>
                                <div className="border-t border-zinc-100 px-5 py-4">
                                    <p className="mb-1 text-sm font-medium text-zinc-900">DNS records</p>
                                    <p className="mb-4 text-sm text-zinc-500">Add these records at your domain provider so the domain points to your store.</p>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <CopyValue label="CNAME (root / @)" value="storefronte.netlify.app" />
                                        <CopyValue label="CNAME (www)" value="storefronte.netlify.app" />
                                    </div>
                                </div>
                                {isVerified && (
                                    <div className="flex items-center justify-between gap-4 border-t border-zinc-100 bg-emerald-50/60 px-5 py-4">
                                        <p className="flex items-center gap-2 text-sm text-emerald-800">
                                            <CheckCircleIcon className="h-5 w-5" /> Your domain is live and served over HTTPS.
                                        </p>
                                        <DLinkButton href={`https://${siteData.customDomain}`} external variant="secondary" icon={ArrowTopRightOnSquareIcon}>
                                            Visit
                                        </DLinkButton>
                                    </div>
                                )}
                            </>
                        )}
                    </Card>

                    {/* Classic editor pages */}
                    <Card>
                        <CardHeader
                            title="Classic editor"
                            description="Edit the pages generated by the setup wizard."
                            icon={PencilIcon}
                            actions={
                                <DLinkButton href={`/editor?subdomain=${siteData.subdomain}`} variant="secondary" icon={PencilIcon}>
                                    Open editor
                                </DLinkButton>
                            }
                        />
                        {pages.length > 0 ? (
                            <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2">
                                {pages.map((pageName) => (
                                    <Link
                                        key={pageName}
                                        href={`/editor?subdomain=${siteData.subdomain}&page=${pageName}`}
                                        className="group flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2.5 text-sm hover:border-zinc-300 hover:bg-zinc-50"
                                    >
                                        <span className="flex items-center gap-2.5 font-medium capitalize text-zinc-700">
                                            <DocumentTextIcon className="h-4 w-4 text-zinc-400" />
                                            {pageName.replace(/-/g, " ")}
                                        </span>
                                        <ArrowRightIcon className="h-4 w-4 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-500" />
                                    </Link>
                                ))}
                            </div>
                        ) : (
                            <p className="px-5 py-6 text-sm text-zinc-500">No pages yet.</p>
                        )}
                    </Card>
                </div>

                {/* Address */}
                <Card>
                    <CardHeader title="Store address" icon={GlobeAltIcon} actions={<Badge tone="green" dot>Live</Badge>} />
                    <CardBody className="space-y-4">
                        <div>
                            <p className="font-medium text-zinc-900">{siteData.companyName}</p>
                            <p className="mt-0.5 truncate font-mono text-xs text-zinc-500">{getSubdomainWithDomain(siteData.subdomain)}</p>
                        </div>
                        <DLinkButton href={getSubdomainUrl(siteData.subdomain)} external variant="secondary" icon={ArrowTopRightOnSquareIcon} className="w-full">
                            Visit store
                        </DLinkButton>
                    </CardBody>
                </Card>
            </div>
            )}
        </div>
    );
};
