"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { saveGeneratedSiteToFirebase, GeneratedSite } from "@/services/firebase";
import { useToast } from "@/hooks/useToast";
import { CaptivatingLoader } from "@/components/ui";
import { StorefrontWizard, StorefrontData } from "@/components/wizard";
import { generateCompleteSite } from "@/services/ai";
import { canCreateStorefront, incrementStorefrontCount, incrementPageCount, getUserPlan } from "@/services/planLimits";
import {
  ChartBarIcon,
  ArrowRightIcon,
  ShoppingCartIcon,
  SparklesIcon,
  PlusIcon,
  ArrowUpIcon,
  ArrowTopRightOnSquareIcon,
  ComputerDesktopIcon,
  GlobeAltIcon,
} from "@heroicons/react/24/outline";
import { CheckCircleIcon as CheckCircleSolid } from "@heroicons/react/20/solid";
import {
  PageHeader,
  DButton,
  DLinkButton,
  Card,
  CardHeader,
  StatCard,
  Trend,
  Badge,
  BadgeTone,
  EmptyState,
  SectionTitle,
  Table,
  THead,
  TBody,
  TR,
  TD,
  TableSkeleton,
  Mono,
  statusTone,
  humanize,
  useFormatMoney,
} from "@/components/dashboard/ui";
import { ecommerceApi, DashboardSummary, SalesSummary } from "@/services/ecommerceApi";
import { useWhatsAppOverview } from "@/hooks/useWhatsApp";
import { useActiveStore } from "@/components/dashboard/useActiveStore";
import { getSubdomainUrl } from "@/utils/domain";
import { TrendsChart } from "@/components/dashboard/TrendsChart";
import { getAnalytics } from "@/services/analytics";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

const listFrom = (data: any): any[] => (Array.isArray(data) ? data : data?.data || data?.rows || []);
const totalFrom = (data: any): number => {
  const list = listFrom(data);
  return Number(data?.total ?? data?.meta?.total ?? data?.pagination?.total ?? list.length) || 0;
};

/** Online storefront orders are recorded as sales with an "Online order #…" note. */
const channelOf = (o: any) => (/^online order/i.test(o?.note || "") ? "Online store" : "POS");

/** Sales without a customer come back as "Walk-in"; online ones are guest checkouts. */
const customerLabel = (o: any, channel: string) =>
  !o?.customer_name || o.customer_name === "Walk-in" ? (channel === "POS" ? "Walk-in" : "Guest checkout") : o.customer_name;

interface AttentionItem {
  key: string;
  title: string;
  detail: string;
  badge: string;
  tone: BadgeTone;
  href: string;
}

export const DashboardPage = () => {
  const formatMoney = useFormatMoney();
  const router = useRouter();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { showSuccess, showError } = useToast();
  const { sites: allSites, active: activeSite, loading: sitesLoading, refresh: refreshSites, select: selectSite } = useActiveStore();

  const [wizardOpen, setWizardOpen] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Plan limits
  const [canCreate, setCanCreate] = useState(true);
  const [maxStorefronts, setMaxStorefronts] = useState(1);

  // Trends chart
  const [salesData, setSalesData] = useState<any[]>([]);
  const [marketingData, setMarketingData] = useState<any[]>([]);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [timePeriod, setTimePeriod] = useState<"daily" | "weekly" | "monthly">("daily");

  // Overview figures
  const [money, setMoney] = useState<DashboardSummary | null>(null);
  const [counts, setCounts] = useState<SalesSummary | null>(null);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [productCount, setProductCount] = useState<number | null>(null);
  const [lowStock, setLowStock] = useState<{ total: number; first?: any } | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const { data: waOverview } = useWhatsAppOverview(user?.business_id || 0);

  // The sidebar's "Create storefront" opens the wizard here via /dashboard?new=1.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("new") === "1") {
      setWizardOpen(true);
      router.replace("/dashboard");
    }
  }, [router]);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push("/signin?callbackUrl=/dashboard");
    }
  }, [isAuthenticated, authLoading, router]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    (async () => {
      setOverviewLoading(true);
      const [moneyRes, countsRes, salesRes, productsRes] = await Promise.allSettled([
        ecommerceApi.getDashboardSummary(),
        ecommerceApi.getSalesSummary(),
        ecommerceApi.getSales({ page: 1, limit: 5, sort: "newest" }),
        // Same rule as the Products page: at or under the product's low-stock level.
        ecommerceApi.getProducts({ page: 1, limit: 200 }),
      ]);
      if (cancelled) return;
      if (moneyRes.status === "fulfilled") setMoney(moneyRes.value);
      if (countsRes.status === "fulfilled") setCounts(countsRes.value);
      if (salesRes.status === "fulfilled") setRecentOrders(listFrom(salesRes.value).slice(0, 5));
      if (productsRes.status === "fulfilled") {
        setProductCount(totalFrom(productsRes.value));
        const low = listFrom(productsRes.value)
          .filter((p) => Number(p.quantity_limit ?? 0) <= Number(p.stock_alert ?? 5))
          .sort((a, b) => Number(a.quantity_limit ?? 0) - Number(b.quantity_limit ?? 0));
        setLowStock({ total: low.length, first: low[0] });
      }
      setOverviewLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  // Plan limits decide whether another storefront can be created.
  useEffect(() => {
    if (!user || !isAuthenticated || sitesLoading) return;
    const userId = String(user.user_id || (user as any).uid || (user as any).id);
    getUserPlan(userId)
      .then((plan) => {
        const max = plan?.limits?.maxStorefronts || 1;
        setMaxStorefronts(max);
        setCanCreate(allSites.length < max);
      })
      .catch((planError) => {
        console.warn("Could not load plan limits:", planError);
        setCanCreate(allSites.length < 1);
        setMaxStorefronts(1);
      });
  }, [user, isAuthenticated, sitesLoading, allSites.length]);

  const loadAnalytics = async (period: "daily" | "weekly" | "monthly" = timePeriod) => {
    if (!user?.business_id) return;
    try {
      setAnalyticsLoading(true);
      const analytics = await getAnalytics(user.business_id, period);
      setSalesData(analytics.sales);
      setMarketingData(analytics.marketing);
    } catch (error) {
      console.error("Error loading analytics:", error);
      setSalesData([]);
      setMarketingData([]);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  useEffect(() => {
    if (user?.business_id) loadAnalytics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.business_id]);

  const handlePeriodChange = (period: "daily" | "weekly" | "monthly") => {
    setTimePeriod(period);
    loadAnalytics(period);
  };

  if (authLoading || (sitesLoading && allSites.length === 0)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <CaptivatingLoader
          loadingTexts={["Accessing your dashboard...", "Loading your storefronts...", "Preparing analytics..."]}
          subText="Just a moment while we get things ready"
        />
      </div>
    );
  }

  if (!isAuthenticated || !user) return null;

  const setupSteps = [
    { label: "Create your storefront", href: "/dashboard?new=1", done: allSites.length > 0 },
    { label: "Add your first product", href: "/dashboard/products/new", done: (productCount ?? 0) > 0 },
    { label: "Connect WhatsApp", href: "/dashboard/whatsapp/connect", done: !!waOverview?.is_connected },
    { label: "Use a custom domain", href: "/dashboard/domains", done: !!(activeSite as any)?.customDomain },
  ];
  const setupDone = setupSteps.filter((s) => s.done).length;

  const attention: AttentionItem[] = [];
  if (lowStock && lowStock.total > 0) {
    const first = lowStock.first;
    attention.push({
      key: "stock",
      title: `${lowStock.total} product${lowStock.total === 1 ? "" : "s"} low or out of stock`,
      detail: first ? `${first.name} has ${Math.max(Number(first.quantity_limit) || 0, 0)} left` : "Restock before they sell out",
      badge: "Low stock",
      tone: "amber",
      href: "/dashboard/products?stock=low",
    });
  }
  if (counts && counts.pending.count > 0) {
    attention.push({
      key: "pending",
      title: `${counts.pending.count} order${counts.pending.count === 1 ? "" : "s"} pending`,
      detail: "Waiting for payment or confirmation",
      badge: "Pending",
      tone: "amber",
      href: "/dashboard/sales",
    });
  }
  if (waOverview && !waOverview.is_connected) {
    attention.push({
      key: "whatsapp",
      title: "Sell on WhatsApp",
      detail: "Connect your number to take orders in chat",
      badge: "Not connected",
      tone: "neutral",
      href: "/dashboard/whatsapp/connect",
    });
  }
  const awaiting = (waOverview?.recent_conversations || []).filter((c) => c.payment_status === "awaiting_payment").length;
  if (awaiting > 0) {
    attention.push({
      key: "wa-pay",
      title: `${awaiting} WhatsApp checkout${awaiting === 1 ? "" : "s"} awaiting payment`,
      detail: "Follow up before the cart goes cold",
      badge: "Follow up",
      tone: "blue",
      href: "/dashboard/whatsapp",
    });
  }

  return (
    <>
      {generating && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-white/95 backdrop-blur-sm">
          <div className="w-full max-w-md p-8">
            <CaptivatingLoader
              loadingTexts={[
                "Sparking your business idea...",
                "Designing a unique brand identity...",
                "Building your digital storefront...",
                "Crafting stunning page layouts...",
                "Optimizing for lightning speed...",
                "Launching your dream store...",
              ]}
              subText="Our AI is building your storefront. This might take a minute."
            />
          </div>
        </div>
      )}

      <div className="space-y-6">
        <PageHeader
          title={`${greeting()}, ${user?.firstname || "there"}`}
          description={activeSite ? `Here's how ${activeSite.companyName} is doing.` : "Here's what's happening with your business."}
          className=""
          actions={
            activeSite ? (
              <>
                <DLinkButton href={getSubdomainUrl(activeSite.subdomain)} external variant="secondary" icon={ArrowTopRightOnSquareIcon}>
                  View store
                </DLinkButton>
                <DLinkButton href="/dashboard/products/new" icon={PlusIcon}>
                  Add product
                </DLinkButton>
              </>
            ) : canCreate ? (
              <DButton icon={PlusIcon} onClick={() => setWizardOpen(true)}>
                Create storefront
              </DButton>
            ) : (
              <DButton icon={ArrowUpIcon} onClick={() => router.push("/dashboard/settings?tab=billing")}>
                Upgrade plan
              </DButton>
            )
          }
        />

        {allSites.length === 0 && (
          <Card className="overflow-hidden">
            <div className="flex flex-col items-start gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
              <div className="rounded-xl bg-[#EFF6FF] p-3 text-[#2563EB]">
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
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard
            label="Gross sales (this month)"
            value={money ? formatMoney(money.totalSales.value) : "—"}
            hint={money ? <Trend value={money.totalSales.percentage_change} /> : undefined}
            loading={overviewLoading}
            href="/dashboard/sales"
          />
          <StatCard
            label="Orders (this month)"
            value={counts ? counts.totalSales.currentMonth.toLocaleString() : "—"}
            hint={counts ? <Trend value={counts.totalSales.percentageChange} /> : undefined}
            loading={overviewLoading}
            href="/dashboard/sales"
          />
          <StatCard
            label="Sales today"
            value={money ? formatMoney(money.todaySales.value) : "—"}
            hint={money ? <Trend value={money.todaySales.percentage_change} suffix="vs same day last month" /> : undefined}
            loading={overviewLoading}
          />
          <StatCard
            label="Products"
            value={productCount === null ? "—" : productCount.toLocaleString()}
            hint={lowStock && lowStock.total > 0 ? <span className="text-[#B45309]">{lowStock.total} low or out of stock</span> : "Stock levels look healthy"}
            loading={overviewLoading}
            href="/dashboard/products"
          />
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">
            {user?.business_id ? (
              <TrendsChart salesData={salesData} marketingData={marketingData} loading={analyticsLoading} onPeriodChange={handlePeriodChange} />
            ) : (
              <Card>
                <EmptyState icon={ChartBarIcon} title="Analytics unavailable" description="Link a business to your account to see sales and traffic trends." />
              </Card>
            )}
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader
                title="Needs attention"
                divider={false}
                actions={!overviewLoading && <span className="text-xs font-medium text-zinc-500">{attention.length} items</span>}
              />
              {overviewLoading ? (
                <div className="space-y-3 px-5 pb-5">
                  {[0, 1].map((i) => (
                    <div key={i} className="h-10 animate-pulse rounded bg-zinc-100" />
                  ))}
                </div>
              ) : attention.length === 0 ? (
                <p className="flex items-center gap-2 px-5 pb-5 text-sm text-zinc-500">
                  <CheckCircleSolid className="h-5 w-5 text-[#15803D]" />
                  You're all caught up.
                </p>
              ) : (
                <ul className="divide-y divide-zinc-100 px-5 pb-2">
                  {attention.map((item) => (
                    <li key={item.key}>
                      <Link href={item.href} className="group flex items-start justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-zinc-900 group-hover:text-[#2563EB]">{item.title}</p>
                          <p className="mt-0.5 text-[13px] text-zinc-500">{item.detail}</p>
                        </div>
                        <Badge tone={item.tone}>{item.badge}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {setupDone < setupSteps.length && (
              <Card>
                <CardHeader title="Get set up" description={`${setupDone} of ${setupSteps.length} done`} divider={false} />
                <div className="px-5">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
                    <div className="h-full rounded-full bg-[#2563EB] transition-all" style={{ width: `${(setupDone / setupSteps.length) * 100}%` }} />
                  </div>
                </div>
                <ul className="p-2">
                  {setupSteps.map((step) => (
                    <li key={step.label}>
                      <Link href={step.href} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-zinc-50">
                        {step.done ? (
                          <CheckCircleSolid className="h-5 w-5 shrink-0 text-[#15803D]" />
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

        {/* Recent orders */}
        <div>
          <SectionTitle
            title="Recent orders"
            action={
              <Link href="/dashboard/sales" className="text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8]">
                View all orders
              </Link>
            }
          />
          <Card className="overflow-hidden">
            {overviewLoading ? (
              <TableSkeleton rows={4} cols={5} />
            ) : recentOrders.length === 0 ? (
              <EmptyState icon={ShoppingCartIcon} title="No orders yet" description="New orders from your store and POS will show up here." />
            ) : (
              <Table>
                <THead columns={["Order", "Customer", "Channel", "Payment", { label: "Total", align: "right" }]} />
                <TBody>
                  {recentOrders.map((o) => {
                    const channel = channelOf(o);
                    const ChannelIcon = channel === "POS" ? ComputerDesktopIcon : GlobeAltIcon;
                    return (
                      <TR key={o.sale_id ?? o.reference}>
                        <TD>
                          <Mono>#{o.reference || o.sale_id}</Mono>
                        </TD>
                        <TD>
                          <span className="font-medium text-zinc-900">{customerLabel(o, channel)}</span>
                          {o.store_name && <span className="text-zinc-500"> · {o.store_name}</span>}
                        </TD>
                        <TD className="whitespace-nowrap text-zinc-600">
                          <span className="inline-flex items-center gap-1.5">
                            <ChannelIcon className="h-4 w-4 text-zinc-400" />
                            {channel}
                          </span>
                        </TD>
                        <TD>
                          <Badge tone={statusTone(o.payment_status)} dot>
                            {humanize(o.payment_status) || "Unpaid"}
                          </Badge>
                        </TD>
                        <TD align="right" className="whitespace-nowrap font-medium tabular-nums text-zinc-900">
                          {formatMoney(o.grand_total)}
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </Card>
        </div>

        <StorefrontWizard
          isOpen={wizardOpen}
          onClose={() => setWizardOpen(false)}
          onComplete={async (data: StorefrontData) => {
            if (!user) {
              showError("Please log in to create a storefront");
              return;
            }

            try {
              setGenerating(true);
              setWizardOpen(false);

              // Check storefront limit before creating
              const userId = String(user.user_id || (user as any).uid || (user as any).id);
              const limitCheck = await canCreateStorefront(userId);

              if (!limitCheck.allowed) {
                showError(
                  limitCheck.message ||
                    `You have reached your plan limit of ${limitCheck.max} storefront${limitCheck.max > 1 ? "s" : ""}. Please upgrade your plan to create more storefronts.`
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

              // Shared header/footer = edit once, reflect everywhere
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

              await saveGeneratedSiteToFirebase(site, user);
              await incrementStorefrontCount(userId);

              // Count pages (only if subdomain is valid)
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

              // Reload the store list everywhere and switch to the new store.
              await refreshSites();
              selectSite(site);

              showSuccess("Storefront created successfully!");
            } catch (error: any) {
              console.error("Error creating storefront:", error);
              showError(error.message || "Failed to create storefront. Please try again.");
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
