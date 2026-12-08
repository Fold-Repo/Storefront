"use client";

import React from "react";
import { RouteTabs } from "./ui";

export const PRODUCT_TABS = [
    { href: "/dashboard/products", label: "All products" },
    { href: "/dashboard/products/categories", label: "Categories" },
    { href: "/dashboard/products/variations", label: "Variations" },
    { href: "/dashboard/products/brands", label: "Brands" },
    { href: "/dashboard/products/units", label: "Units" },
    { href: "/dashboard/products/import", label: "Bulk import" },
];

export const ProductsTabs: React.FC<{ className?: string }> = ({ className }) => <RouteTabs tabs={PRODUCT_TABS} className={className} />;

/** Two-column "create on the left, list on the right" layout used by catalog setup pages. */
export const CatalogLayout: React.FC<{ form: React.ReactNode; children: React.ReactNode }> = ({ form, children }) => (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="lg:sticky lg:top-6">{form}</div>
        <div className="lg:col-span-2">{children}</div>
    </div>
);
