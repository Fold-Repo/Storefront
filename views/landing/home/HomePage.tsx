"use client";

import { Navbar } from "@/components/nav";
import React, { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { MotionConfig } from "framer-motion";
import { Footer } from "@/components/footer";
import { StorefrontWizard, StorefrontData } from "@/components/wizard";
import { SubscriptionPlans } from "./sections/SubscriptionPlans";
import { Hero } from "./sections/Hero";
import { BuilderDemo, type BuilderDemoHandle } from "./sections/BuilderDemo";
import { Features } from "./sections/Features";
import { HowItWorks } from "./sections/HowItWorks";
import { Testimonials } from "./sections/Testimonials";
import { FinalCta } from "./sections/FinalCta";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { generateCompleteSite } from "@/services/ai";
import { saveGeneratedSiteToFirebase, clearWizardLocally, GeneratedSite } from "@/services/firebase";
import { canCreateStorefront, incrementStorefrontCount, incrementPageCount } from "@/services/planLimits";
import { createDefaultPageSettings } from "@/services/pageSettings";
import { CaptivatingLoader } from "@/components/ui";

const HomePage = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showSuccess, showError } = useToast();
  const { user } = useAuth();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const demoRef = useRef<BuilderDemoHandle>(null);

  /** Scroll to the interactive demo and start its guided tour. */
  const tryDemo = useCallback(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("demo")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    window.setTimeout(() => demoRef.current?.startTour(), reduce ? 50 : 650);
  }, []);

  useEffect(() => {
    // Check if user should continue wizard after verification
    const continueWizard = searchParams.get("continueWizard");
    if (continueWizard === "true") {
      setWizardOpen(true);
      showSuccess("Email verified! Continue creating your storefront.");
      // Clean up URL
      if (typeof window !== "undefined") {
        window.history.replaceState({}, "", "/");
      }
    }

    // Handle scroll to sections if URL has hash
    if (typeof window !== "undefined" && window.location.hash) {
      setTimeout(() => {
        const sectionId = window.location.hash.substring(1);
        const section = document.getElementById(sectionId);
        if (section) {
          section.scrollIntoView({ behavior: "smooth" });
        }
      }, 100);
    }
  }, [searchParams, showSuccess]);

  const handleWizardComplete = async (data: StorefrontData) => {
    if (!user) {
      showError("Please log in to create a storefront");
      router.push("/signin?callbackUrl=/");
      return;
    }

    try {
      setGenerating(true);

      // Check storefront limit before creating
      const userId = String(user.user_id);
      const limitCheck = await canCreateStorefront(userId);

      if (!limitCheck.allowed) {
        showError(
          limitCheck.message ||
          `You have reached your plan limit of ${limitCheck.max} storefront${limitCheck.max > 1 ? 's' : ''}. Please upgrade your plan to create more storefronts.`
        );
        setGenerating(false);
        return;
      }

      showSuccess("Generating your storefront pages... This may take a few minutes.");
      console.log('🚀 Starting storefront generation for:', data.companyName);

      // Generate pages using AI service (includes shared header/footer)
      const { pages: generatedPages, sharedHeader, sharedFooter } = await generateCompleteSite({
        wizardData: {
          ideaScope: data.ideaScope,
          companyName: data.companyName,
          description: data.description,
          subdomain: data.subdomain,
          logoPreview: data.logoPreview,
          layout: (data.layout || 'multi-page') as 'single-page' | 'multi-page',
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

      console.log('✅ Storefront generation completed. Pages generated:', Object.keys(generatedPages).length);

      // Create GeneratedSite object (shared header/footer = edit once, reflect everywhere)
      const site: GeneratedSite = {
        userId: userId,
        userEmail: user.email,
        subdomain: data.subdomain,
        companyName: data.companyName,
        businessNiche: data.ideaScope,
        layout: data.layout || 'multi-page',
        theme: data.theme || {
          primaryColor: "#3B82F6",
          fontFamily: "Inter",
          designFeel: "modern",
        },
        pages: generatedPages,
        sharedHeader,
        sharedFooter,
        status: "completed",
        generatedAt: new Date(),
        updatedAt: new Date(),
      };

      // Save to Firebase
      await saveGeneratedSiteToFirebase(site, user);

      // Initialize default page settings (about, contact, etc.)
      await createDefaultPageSettings(data.subdomain, userId);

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

      // Clear wizard progress from browser and Firebase so it doesn't load again
      clearWizardLocally();
      if (user) {
        try {
          const { clearWizardFromFirebase } = await import("@/services/firebase");
          await clearWizardFromFirebase(user);
        } catch (error) {
          console.error("Error clearing Firebase wizard:", error);
        }
      }

      showSuccess("Storefront created successfully! Redirecting to dashboard...");

      setTimeout(() => {
        router.push("/dashboard");
      }, 1500);
    } catch (error: unknown) {
      console.error("Error creating storefront:", error);
      const errorMessage = (error instanceof Error && error.message) || "Failed to create storefront. Please try again.";
      showError(errorMessage);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-white text-slate-900 antialiased">
        {/* Full-screen loading animation while the AI wizard generates a store */}
        {generating && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-white/90 backdrop-blur-sm">
            <div className="max-w-md w-full">
              <CaptivatingLoader
                loadingTexts={[
                  "Sparking your business idea...",
                  "Designing a unique brand identity...",
                  "Coding your digital storefront...",
                  "Optimizing for lightning speed...",
                  "Launching your dream store..."
                ]}
                subText="Our AI is building your storefront. This might take a minute."
              />
            </div>
          </div>
        )}

        <Navbar />

        <main id="main">
          <Hero onTryDemo={tryDemo} />
          <BuilderDemo ref={demoRef} />
          <Features />
          <HowItWorks onOpenWizard={() => setWizardOpen(true)} />
          <SubscriptionPlans />
          <Testimonials />
          <FinalCta onTryDemo={tryDemo} />
        </main>

        <Footer />

        {/* AI storefront wizard (also reopened after email verification via ?continueWizard=true) */}
        <StorefrontWizard
          isOpen={wizardOpen}
          onClose={() => setWizardOpen(false)}
          onComplete={handleWizardComplete}
        />
      </div>
    </MotionConfig>
  );
};

export default HomePage;
