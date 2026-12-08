import { Inter, JetBrains_Mono } from "next/font/google";

/** Stitch type system: Inter for UI, JetBrains Mono for order ids and SKUs. */
export const dashboardSans = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-dashboard-sans", display: "swap" });
export const dashboardMono = JetBrains_Mono({ subsets: ["latin"], weight: ["500"], variable: "--font-dashboard-mono", display: "swap" });
