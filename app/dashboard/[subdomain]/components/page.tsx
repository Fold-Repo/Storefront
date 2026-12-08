"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { getAllDummyTemplates, DummyTemplate } from "@/lib/dummyDataTemplates";
import { PageHeader } from "@/components/dashboard/ui";
import { Button } from "@/components/ui";
import {
  CheckCircleIcon,
  XMarkIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline";

export default function DynamicComponentsConfigPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();
  const subdomain = params?.subdomain as string;
  
  const [templates, setTemplates] = useState<DummyTemplate[]>([]);
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [companyName, setCompanyName] = useState("Your Store");

  useEffect(() => {
    if (subdomain) {
      // Load company name from storefront data
      // For now, use subdomain as fallback
      setCompanyName(subdomain.charAt(0).toUpperCase() + subdomain.slice(1));
    }
    
    // Load all templates
    const allTemplates = getAllDummyTemplates(companyName);
    setTemplates(allTemplates);
  }, [subdomain, companyName]);

  // Group templates by category
  const templatesByCategory = templates.reduce((acc, template) => {
    if (!acc[template.category]) {
      acc[template.category] = [];
    }
    acc[template.category].push(template);
    return acc;
  }, {} as Record<string, DummyTemplate[]>);

  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplate(templateId);
  };

  const handleApplyTemplate = async () => {
    if (!selectedType || !selectedTemplate) {
      showError("Please select a component type and template");
      return;
    }

    setLoading(true);
    try {
      // TODO: Save template selection to Firebase/backend
      // This would update the storefront's dynamic component configuration
      
      showSuccess(`Template applied successfully! The ${selectedType} component will be updated.`);
      
      // Redirect back to editor after a short delay
      setTimeout(() => {
        router.push(`/editor?subdomain=${subdomain}`);
      }, 1500);
    } catch (error: any) {
      console.error("Error applying template:", error);
      showError("Failed to apply template. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const selectedTypeTemplates = selectedType 
    ? templates.filter(t => t.id === selectedType || t.category === selectedType)
    : [];

  return (
    <div>
      <PageHeader
        back={{ href: `/editor?subdomain=${subdomain}`, label: "Editor" }}
        title="Components"
        description="Choose designs for your menu, footer and other shared parts of your store."
      />
      <div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Sidebar - Component Types */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl border border-zinc-200 shadow-[0_1px_2px_rgba(0,0,0,0.04)] p-6 lg:sticky lg:top-6">
              <h2 className="text-lg font-semibold text-zinc-900 mb-4">Component Types</h2>
              <div className="space-y-2">
                {Object.keys(templatesByCategory).map((category) => (
                  <div key={category}>
                    <h3 className="text-sm font-medium text-zinc-500 uppercase tracking-wide mb-2">
                      {category}
                    </h3>
                    {templatesByCategory[category].map((template) => (
                      <button
                        key={template.id}
                        onClick={() => {
                          setSelectedType(template.id);
                          setSelectedTemplate(null);
                        }}
                        className={`w-full text-left px-4 py-3 rounded-lg transition-all ${
                          selectedType === template.id
                            ? "bg-blue-50 border-2 border-blue-500 text-blue-700"
                            : "bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border-2 border-transparent"
                        }`}
                      >
                        <div className="font-medium">{template.name}</div>
                        <div className="text-xs text-zinc-500 mt-1">{template.description}</div>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Main Content - Template Selection */}
          <div className="lg:col-span-2">
            {!selectedType ? (
              <div className="bg-white rounded-xl border border-zinc-200 shadow-[0_1px_2px_rgba(0,0,0,0.04)] p-12 text-center">
                <SparklesIcon className="w-16 h-16 text-zinc-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-zinc-900 mb-2">
                  Select a Component Type
                </h3>
                <p className="text-zinc-500">
                  Choose a component type from the sidebar to view available design templates
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="bg-white rounded-xl border border-zinc-200 shadow-[0_1px_2px_rgba(0,0,0,0.04)] p-6">
                  <h2 className="text-xl font-semibold text-zinc-900 mb-2">
                    {templates.find(t => t.id === selectedType)?.name || "Component"}
                  </h2>
                  <p className="text-zinc-500 text-sm">
                    {templates.find(t => t.id === selectedType)?.description}
                  </p>
                </div>

                {/* Template Options */}
                <div className="space-y-4">
                  {/* Default Template */}
                  <div
                    onClick={() => handleSelectTemplate("default")}
                    className={`bg-white rounded-xl border border-zinc-200 shadow-[0_1px_2px_rgba(0,0,0,0.04)] p-6 cursor-pointer transition-all border-2 ${
                      selectedTemplate === "default"
                        ? "border-blue-500 ring-2 ring-blue-200"
                        : "border-transparent hover:border-zinc-200"
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <h3 className="font-semibold text-zinc-900">Default Design</h3>
                          {selectedTemplate === "default" && (
                            <CheckCircleIcon className="w-5 h-5 text-blue-500" />
                          )}
                        </div>
                        <p className="text-sm text-zinc-500">
                          The current default design for this component
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 p-4 bg-zinc-50 rounded-lg border border-zinc-200">
                      <div
                        className="preview-container"
                        dangerouslySetInnerHTML={{
                          __html: templates.find(t => t.id === selectedType)?.html || "",
                        }}
                      />
                    </div>
                  </div>

                  {/* Additional template designs can be added here */}
                  <div className="bg-zinc-50 rounded-xl p-8 text-center border-2 border-dashed border-zinc-300">
                    <SparklesIcon className="w-12 h-12 text-zinc-400 mx-auto mb-4" />
                    <h3 className="font-semibold text-zinc-700 mb-2">More Designs Coming Soon</h3>
                    <p className="text-sm text-zinc-500">
                      Additional design templates will be available here
                    </p>
                  </div>
                </div>

                {/* Apply Button */}
                {selectedTemplate && (
                  <div className="bg-white rounded-xl border border-zinc-200 shadow-[0_1px_2px_rgba(0,0,0,0.04)] p-6 sticky bottom-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-zinc-500">Selected Template</p>
                        <p className="font-semibold text-zinc-900">
                          {selectedTemplate === "default" ? "Default Design" : "Custom Design"}
                        </p>
                      </div>
                      <Button
                        onClick={handleApplyTemplate}
                        isDisabled={loading}
                        className="px-6"
                      >
                        {loading ? "Applying..." : "Apply Template"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <style jsx global>{`
        .preview-container {
          pointer-events: none;
        }
        .preview-container * {
          pointer-events: none;
        }
      `}</style>
    </div>
  );
}
