"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { loadGeneratedSiteFromFirebase, saveGeneratedSiteToFirebase, GeneratedSite, loadAllUserSites } from "@/services/firebase";
import { useToast } from "@/hooks/useToast";
import { Button, CaptivatingLoader } from "@/components/ui";
import { Input } from "@/components/ui/form";
import { StorefrontWizard, StorefrontData } from "@/components/wizard";
import { generateCompleteSite } from "@/services/ai";
import { canCreateStorefront, incrementStorefrontCount, incrementPageCount, getUserPlan } from "@/services/planLimits";
import { SiteSwitcher } from "@/components/dashboard/SiteSwitcher";
import {
  ChartBarIcon,
  GlobeAltIcon,
  DocumentTextIcon,
  Cog6ToothIcon,
  ArrowRightIcon,
  EyeIcon,
  ShoppingCartIcon,
  CubeIcon,
  CheckCircleIcon,
  XCircleIcon,
  PencilIcon,
  LinkIcon,
  SparklesIcon,
  ShieldCheckIcon,
  PlusIcon,
  ArrowUpIcon,
  ChatBubbleLeftRightIcon,
  MegaphoneIcon,
  ArrowTopRightOnSquareIcon,
  PaintBrushIcon,
} from "@heroicons/react/24/outline";
import { CheckCircleIcon as CheckCircleSolid } from "@heroicons/react/20/solid";
import {
  PageHeader,
  DButton,
  DLinkButton,
  Card,
  CardHeader,
  CardBody,
  StatCard,
  Badge,
  EmptyState,
  TableSkeleton,
  statusTone,
  formatMoney,
  formatDate,
} from "@/components/dashboard/ui";
import { ecommerceApi } from "@/services/ecommerceApi";
import { useWhatsAppOverview } from "@/hooks/useWhatsApp";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

const listFrom = (data: any): any[] => (Array.isArray(data) ? data : data?.data || data?.rows || []);
const totalFrom = (data: any): number => {
  const list = listFrom(data);
  return Number(data?.total ?? data?.meta?.total ?? data?.pagination?.total ?? list.length) || 0;
};
import Link from "next/link";
import Image from "next/image";
import { NAV_CONSTANT } from "@/constants";
import { getMainDomain, getSubdomainUrl, getSubdomainWithDomain } from "@/utils/domain";
import { UserProfileDropdown } from "@/components/nav/UserProfileDropdown";
import { TrendsChart } from "@/components/dashboard/TrendsChart";
import { getAnalytics } from "@/services/analytics";

export const DashboardPage = () => {
  const router = useRouter();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { showSuccess, showError } = useToast();

  // Multi-site state
  const [allSites, setAllSites] = useState<GeneratedSite[]>([]);
  const [activeSite, setActiveSite] = useState<GeneratedSite | null>(null);
  const [siteData, setSiteData] = useState<GeneratedSite | null>(null);
  const [loading, setLoading] = useState(true);
  const [subdomain, setSubdomain] = useState("");
  const [customDomain, setCustomDomain] = useState("");
  const [savingDomain, setSavingDomain] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);

  // Plan limits state
  const [canCreate, setCanCreate] = useState(true);
  const [maxStorefronts, setMaxStorefronts] = useState(1);

  // Generation state
  const [generating, setGenerating] = useState(false);

  // Stats (placeholder - will come from API)
  const [stats, setStats] = useState({
    totalVisits: 0,
    totalViews: 0,
    totalProducts: 0,
    totalOrders: 0,
  });

  // Analytics data
  const [salesData, setSalesData] = useState<any[]>([]);
  const [marketingData, setMarketingData] = useState<any[]>([]);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [timePeriod, setTimePeriod] = useState<"daily" | "weekly" | "monthly">("daily");

  // Overview data (recent orders, product count)
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [productCount, setProductCount] = useState<number | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const { data: waOverview } = useWhatsAppOverview(user?.business_id || 0);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    (async () => {
      setOverviewLoading(true);
      const [salesRes, productsRes] = await Promise.allSettled([
        ecommerceApi.getSales({ page: 1, limit: 5 }),
        ecommerceApi.getProducts({ page: 1, limit: 1 }),
      ]);
      if (cancelled) return;
      if (salesRes.status === "fulfilled") setRecentOrders(listFrom(salesRes.value).slice(0, 5));
      if (productsRes.status === "fulfilled") setProductCount(totalFrom(productsRes.value));
      setOverviewLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  // Check authentication
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push("/signin?callbackUrl=/dashboard");
    }
  }, [isAuthenticated, authLoading, router]);

  // Load ALL user sites and plan limits
  useEffect(() => {
    const loadSitesAndPlan = async () => {
      if (!user || !isAuthenticated) return;

      try {
        setLoading(true);
        const userId = String(user.user_id || (user as any).uid || (user as any).id);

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
          setSubdomain(active.subdomain || "");
        }

        // Check plan limits
        try {
          const plan = await getUserPlan(userId);
          if (plan) {
            setMaxStorefronts(plan.limits?.maxStorefronts || 1);
            const currentCount = sites.length;
            setCanCreate(currentCount < (plan.limits?.maxStorefronts || 1));
          }
        } catch (planError) {
          console.warn("Could not load plan limits:", planError);
          // Default to allowing creation if plan check fails
          setCanCreate(sites.length < 1);
          setMaxStorefronts(1);
        }

      } catch (error) {
        console.error("Error loading sites:", error);
        showError("Failed to load website data");
      } finally {
        setLoading(false);
      }
    };

    loadSitesAndPlan();
  }, [user, isAuthenticated, showError]);

  // Load analytics data
  const loadAnalytics = async (period: "daily" | "weekly" | "monthly" = timePeriod) => {
    if (!user?.business_id) return;

    try {
      setAnalyticsLoading(true);
      const analytics = await getAnalytics(user.business_id, period);
      setSalesData(analytics.sales);
      setMarketingData(analytics.marketing);
      setStats({
        totalVisits: analytics.summary.totalVisits,
        totalViews: analytics.summary.totalPageViews,
        totalProducts: 0, // This would come from products API
        totalOrders: analytics.summary.totalOrders,
      });
    } catch (error) {
      console.error("Error loading analytics:", error);
      // Don't show error to user, just use empty data
      setSalesData([]);
      setMarketingData([]);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  useEffect(() => {
    if (user?.business_id) {
      loadAnalytics();
    }
  }, [user?.business_id]);

  const handlePeriodChange = (period: "daily" | "weekly" | "monthly") => {
    setTimePeriod(period);
    loadAnalytics(period);
  };

  // Handle custom domain save
  const handleSaveDomain = async () => {
    if (!siteData || !user) return;

    try {
      setSavingDomain(true);

      // TODO: Call API to save custom domain
      // await saveCustomDomain(user, customDomain);

      showSuccess("Custom domain saved successfully!");

      // Update site data
      setSiteData({
        ...siteData,
        // Add customDomain field when API is ready
      });
    } catch (error) {
      console.error("Error saving domain:", error);
      showError("Failed to save custom domain");
    } finally {
      setSavingDomain(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <CaptivatingLoader
          loadingTexts={["Accessing your dashboard...", "Loading your storefronts...", "Preparing analytics..."]}
          subText="Just a moment while we get things ready"
        />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return null;
  }

  const pages = siteData ? Object.keys(siteData.pages || {}) : [];

  const setupSteps = [
    { label: "Create your storefront", href: "/dashboard", done: allSites.length > 0 },
    { label: "Add your first product", href: "/dashboard/products/new", done: (productCount ?? 0) > 0 },
    { label: "Connect WhatsApp", href: "/dashboard/whatsapp/connect", done: !!waOverview?.is_connected },
    { label: "Use a custom domain", href: "/dashboard/domains", done: !!(siteData as any)?.customDomain },
  ];

  // Handle site selection
  const handleSiteSelect = (site: GeneratedSite) => {
    setActiveSite(site);
    setSiteData(site);
    setSubdomain(site.subdomain || "");
    localStorage.setItem('active_storefront', site.subdomain);
  };

  return (
    <>
      {/* Full-screen Loading Animation */}
      {generating && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-white/95 backdrop-blur-sm">
          <div className="max-w-md w-full p-8">
            <CaptivatingLoader
              loadingTexts={[
                "Sparking your business idea...",
                "Designing a unique brand identity...",
                "Building your digital storefront...",
                "Crafting stunning page layouts...",
                "Optimizing for lightning speed...",
                "Launching your dream store..."
              ]}
              subText="Our AI is building your storefront. This might take a minute."
            />
          </div>
        </div>
      )}

      <div className="space-y-6">
        <PageHeader
          title={`${greeting()}, ${user?.firstname || "there"}`}
          description="Here's what's happening with your store."
          actions={
            allSites.length > 0 ? (
              <div className="w-full sm:w-72">
                <SiteSwitcher
                  sites={allSites}
                  activeSite={activeSite}
                  onSelect={handleSiteSelect}
                  onCreateNew={() => setWizardOpen(true)}
                  canCreate={canCreate}
                  maxSites={maxStorefronts}
                  onUpgrade={() => router.push('/dashboard/settings?tab=billing')}
                />
              </div>
            ) : canCreate ? (
              <DButton icon={PlusIcon} onClick={() => setWizardOpen(true)}>
                Create storefront
              </DButton>
            ) : (
              <DButton icon={ArrowUpIcon} onClick={() => router.push('/dashboard/settings?tab=billing')}>
                Upgrade plan
              </DButton>
            )
          }
        />

        {/* No storefront yet */}
        {allSites.length === 0 && !loading && (
          <Card className="overflow-hidden">
            <div className="flex flex-col items-start gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
              <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                <SparklesIcon className="h-7 w-7" />
              </div>
              <div className="flex-1">
                <h2 className="text-lg font-semibold text-zinc-900">Create your first storefront</h2>
                <p className="mt-1 max-w-xl text-sm text-zinc-500">
                  Answer a few questions and our AI builds a ready-to-sell store for you in minutes. You can change everything later.
                </p>
              </div>
              <DButton icon={SparklesIcon} onClick={() => setWizardOpen(true)} disabled={!canCreate}>
                Start the wizard
              </DButton>
            </div>
          </Card>
        )}

        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Store visits" value={stats.totalVisits.toLocaleString()} icon={EyeIcon} loading={analyticsLoading} />
          <StatCard label="Page views" value={stats.totalViews.toLocaleString()} icon={ChartBarIcon} loading={analyticsLoading} />
          <StatCard label="Orders" value={stats.totalOrders.toLocaleString()} icon={ShoppingCartIcon} loading={analyticsLoading} href="/dashboard/sales" />
          <StatCard label="Products" value={productCount === null ? "—" : productCount.toLocaleString()} icon={CubeIcon} loading={productCount === null && overviewLoading} href="/dashboard/products" />
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Chart */}
          <div className="xl:col-span-2">
            {user?.business_id ? (
              <TrendsChart
                salesData={salesData}
                marketingData={marketingData}
                loading={analyticsLoading}
                onPeriodChange={handlePeriodChange}
              />
            ) : (
              <Card>
                <EmptyState icon={ChartBarIcon} title="Analytics unavailable" description="Link a business to your account to see sales and traffic trends." />
              </Card>
            )}
          </div>

          {/* Right column */}
          <div className="space-y-6">
            {/* Your store */}
            <Card>
              <CardHeader
                title="Your store"
                icon={GlobeAltIcon}
                actions={siteData ? <Badge tone="green" dot>Live</Badge> : <Badge>Not launched</Badge>}
              />
              <CardBody className="space-y-4">
                {siteData ? (
                  <>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-zinc-900">{siteData.companyName}</p>
                      <a
                        href={getSubdomainUrl(subdomain)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 block truncate font-mono text-xs text-zinc-500 hover:text-blue-600"
                      >
                        {subdomain}.{getMainDomain()}
                      </a>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <DLinkButton href={getSubdomainUrl(subdomain)} external variant="secondary" icon={ArrowTopRightOnSquareIcon}>
                        Visit
                      </DLinkButton>
                      <DLinkButton href="/builder" icon={PaintBrushIcon}>
                        Edit store
                      </DLinkButton>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-zinc-500">Create a storefront to get your own web address.</p>
                )}
              </CardBody>
            </Card>

            {/* Setup checklist */}
            {setupSteps.some((s) => !s.done) && (
              <Card>
                <CardHeader
                  title="Get set up"
                  description={`${setupSteps.filter((s) => s.done).length} of ${setupSteps.length} done`}
                />
                <div className="px-5 pt-3">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all"
                      style={{ width: `${(setupSteps.filter((s) => s.done).length / setupSteps.length) * 100}%` }}
                    />
                  </div>
                </div>
                <ul className="p-2">
                  {setupSteps.map((step) => (
                    <li key={step.label}>
                      <Link
                        href={step.href}
                        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-zinc-50"
                      >
                        {step.done ? (
                          <CheckCircleSolid className="h-5 w-5 shrink-0 text-emerald-500" />
                        ) : (
                          <span className="h-5 w-5 shrink-0 rounded-full border-2 border-dashed border-zinc-300" />
                        )}
                        <span className={step.done ? "text-zinc-400 line-through" : "font-medium text-zinc-700"}>{step.label}</span>
                        {!step.done && <ArrowRightIcon className="ml-auto h-4 w-4 text-zinc-300" />}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Recent orders */}
          <Card className="xl:col-span-2 overflow-hidden">
            <CardHeader
              title="Recent orders"
              actions={
                <Link href="/dashboard/sales" className="text-sm font-medium text-blue-600 hover:text-blue-700">
                  View all
                </Link>
              }
            />
            {overviewLoading ? (
              <TableSkeleton rows={4} cols={4} />
            ) : recentOrders.length === 0 ? (
              <EmptyState icon={ShoppingCartIcon} title="No orders yet" description="New orders from your store will show up here." />
            ) : (
              <ul className="divide-y divide-zinc-100">
                {recentOrders.map((o) => (
                  <li key={o.id ?? o.invoice_no} className="flex items-center gap-4 px-5 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-zinc-900">{o.customer?.name || "Guest"}</p>
                      <p className="text-xs text-zinc-500">
                        #{o.invoice_no || o.id} · {formatDate(o.created_at || o.transaction_date)}
                      </p>
                    </div>
                    <Badge tone={statusTone(o.status)}>{o.status || "Pending"}</Badge>
                    <p className="w-28 text-right font-medium tabular-nums text-zinc-900">{formatMoney(o.final_total)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Grow */}
          <Card>
            <CardHeader title="Grow your sales" icon={MegaphoneIcon} />
            <div className="p-2">
              {[
                { href: "/dashboard/whatsapp", icon: ChatBubbleLeftRightIcon, title: "WhatsApp commerce", desc: "Chat with shoppers and take orders" },
                { href: "/dashboard/whatsapp/campaigns", icon: MegaphoneIcon, title: "Campaigns", desc: "Send broadcasts to your subscribers" },
                { href: "/dashboard/domains", icon: GlobeAltIcon, title: "Custom domain", desc: "Use your own web address" },
              ].map((l) => (
                <Link key={l.href} href={l.href} className="group flex items-start gap-3 rounded-lg px-3 py-3 hover:bg-zinc-50">
                  <div className="rounded-lg bg-zinc-100 p-2 text-zinc-600 group-hover:bg-blue-50 group-hover:text-blue-600">
                    <l.icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-zinc-900">{l.title}</p>
                    <p className="text-xs text-zinc-500">{l.desc}</p>
                  </div>
                  <ArrowRightIcon className="mt-1 h-4 w-4 text-zinc-300 group-hover:text-zinc-500" />
                </Link>
              ))}
            </div>
          </Card>
        </div>

        <StorefrontWizard
          isOpen={wizardOpen}
          onClose={() => setWizardOpen(false)}
          onComplete={async (data: StorefrontData) => {
            if (!user) {
              console.error("Dashboard: No user found during wizard completion");
              showError("Please log in to create a storefront");
              return;
            }

            console.log("Dashboard: Wizard completed, starting site generation for user:", user);

            try {
              setGenerating(true);
              setWizardOpen(false);

              // Check storefront limit before creating
              const userId = String(user.user_id || (user as any).uid || (user as any).id);
              console.log("Dashboard: Check permissions for userId:", userId);
              const limitCheck = await canCreateStorefront(userId);

              if (!limitCheck.allowed) {
                showError(
                  limitCheck.message ||
                  `You have reached your plan limit of ${limitCheck.max} storefront${limitCheck.max > 1 ? 's' : ''}. Please upgrade your plan to create more storefronts.`
                );
                setGenerating(false);
                return;
              }

              showSuccess("Generating your storefront pages...");

              // Generate pages using AI service (includes shared header/footer)
              const { pages: generatedPages, sharedHeader, sharedFooter } = await generateCompleteSite({
                wizardData: {
                  ideaScope: data.ideaScope,
                  companyName: data.companyName,
                  description: data.description,
                  subdomain: data.subdomain,
                  logoPreview: data.logoPreview,
                  layout: data.layout,
                  theme: data.theme || {
                    primaryColor: "#3B82F6",
                    secondaryColor: "#64748B",
                    accentColor: "#8B5CF6",
                    fontFamily: "Inter",
                    designFeel: "modern",
                    primaryCtaText: "Shop Now",
                    secondaryCtaText: "Learn More",
                  },
                },
                userId: userId,
              });

              // Create GeneratedSite object (shared header/footer = edit once, reflect everywhere)
              const site: GeneratedSite = {
                userId: userId,
                userEmail: user.email,
                subdomain: data.subdomain,
                companyName: data.companyName,
                businessNiche: data.ideaScope,
                theme: data.theme || {
                  primaryColor: "#3B82F6",
                  fontFamily: "Inter",
                  designFeel: "modern",
                },
                layout: data.layout,
                pages: generatedPages,
                sharedHeader,
                sharedFooter,
                status: "completed",
                generatedAt: new Date(),
                updatedAt: new Date(),
              };

              // Save to Firebase
              console.log("Dashboard: Saving generated site to Firebase...", site);
              await saveGeneratedSiteToFirebase(site, user);
              console.log("Dashboard: Site saved successfully to Firebase");

              // Increment storefront count
              await incrementStorefrontCount(userId);

              // Count pages and increment page count (only if subdomain is valid)
              if (data.subdomain && data.subdomain.length > 0) {
                const pageCount = Object.keys(generatedPages).length;
                for (let i = 0; i < pageCount; i++) {
                  await incrementPageCount(userId, data.subdomain);
                }
              } else {
                console.warn("Subdomain is empty, skipping page count increment");
              }

              // Clear wizard progress from browser and Firebase
              const { clearWizardLocally, clearWizardFromFirebase } = await import("@/services/firebase");
              clearWizardLocally();
              try {
                await clearWizardFromFirebase(user);
              } catch (error) {
                console.error("Error clearing Firebase wizard:", error);
              }

              // Reload site data to update the dashboard
              const updatedSite = await loadGeneratedSiteFromFirebase(user);
              if (updatedSite) {
                setSiteData(updatedSite);
                setSubdomain(updatedSite.subdomain || "");
              }

              showSuccess("Storefront created successfully!");
            } catch (error: any) {
              console.error("Error creating storefront:", error);
              console.error("Dashboard: Full error detail:", JSON.stringify(error, null, 2));
              const errorMessage = error.message || "Failed to create storefront. Please try again.";
              showError(errorMessage);
            } finally {
              setGenerating(false);
            }
          }}
        />
      </div>
    </>
  );
};

export default DashboardPage;
