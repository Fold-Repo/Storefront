import apiClient from "@/lib/apiClient";
import { ENDPOINT } from "@/constants";

export interface PaginationParams {
    page?: number;
    limit?: number;
    search?: string;
    [key: string]: string | number | undefined;
}

/** GET /dashboard/summary-cards: this month's money figures vs last month. */
export interface DashboardSummary {
    totalSales: { value: number; last_month: number; percentage_change: number };
    totalPurchases: { value: number; last_month: number; percentage_change: number };
    salesReturn: { value: number; last_month: number; percentage_change: number };
    todaySales: { value: number; last_month: number; percentage_change: number };
}

interface SaleCount {
    count: number;
    currentMonth: number;
    lastMonth: number;
    percentageChange: number;
}
/** GET /sales/summary/cards: order counts by status. */
export interface SalesSummary {
    totalSales: SaleCount;
    completed: SaleCount;
    pending: SaleCount;
    cancelled: SaleCount;
}

export interface ProductPayload {
    name: string;
    description: string;
    sku: string;
    barcodeSymbology: string;
    category_id: number;
    brand_id?: number;
    product_unit: number;
    quantityLimit: number;
    expiryDate?: string;
    status: "Active" | "Inactive";
    note?: string;
    productType: "Simple" | "Variation";
    productCost?: number;
    productPrice?: number;
    stockAlert?: number;
    tax?: {
        amount: number;
        type: "exclusive" | "inclusive";
    };
    images?: Array<{ url: string; public_id: string }>;
    variations?: any[];
}

export interface UploadedImage {
    url: string;
    public_id: string;
}

export interface NotificationSettings {
    order_confirmation: boolean;
    shipping_updates: boolean;
    low_stock_alerts: boolean;
    marketing_emails: boolean;
}

export const ecommerceApi = {
    // Images (Cloudinary via the backend). Returns [{ url, public_id }].
    uploadImages: async (files: File[], folder: "products" | "categories" | "users" = "products"): Promise<UploadedImage[]> => {
        const form = new FormData();
        files.forEach((f) => form.append("images", f));
        form.append("folder", folder);
        const response = await apiClient.post("/uploads/mulitple", form, {
            headers: { "Content-Type": "multipart/form-data" },
        });
        return response.data?.data || [];
    },

    // Merchant notification preferences
    getNotificationSettings: async (): Promise<NotificationSettings> => {
        const response = await apiClient.get("/notification-settings");
        return response.data?.data;
    },
    updateNotificationSettings: async (patch: Partial<NotificationSettings>): Promise<NotificationSettings> => {
        const response = await apiClient.patch("/notification-settings", patch);
        return response.data?.data;
    },

    /** Sets the currency the merchant's business trades in (owners only). */
    updateBusinessCurrency: async (currency: string) => {
        const response = await apiClient.put("/users/profile", { currency });
        return response.data?.data;
    },

    // Products
    getProducts: async (params?: PaginationParams) => {
        const response = await apiClient.get(ENDPOINT.PRODUCTS, { params });
        return response.data;
    },
    getProductById: async (id: string | number) => {
        const response = await apiClient.get(`${ENDPOINT.PRODUCTS}/${id}`);
        return response.data;
    },
    createProduct: async (payload: ProductPayload) => {
        const response = await apiClient.post(ENDPOINT.PRODUCTS, payload);
        return response.data;
    },
    updateProduct: async (id: string | number, payload: Partial<ProductPayload>) => {
        const response = await apiClient.patch(`${ENDPOINT.PRODUCTS}/${id}`, payload);
        return response.data;
    },
    deleteProduct: async (id: string | number) => {
        const response = await apiClient.delete(`${ENDPOINT.PRODUCTS}/${id}`);
        return response.data;
    },

    // Categories
    getCategories: async () => {
        try {
            const response = await apiClient.get(ENDPOINT.CATEGORIES);
            return response.data;
        } catch (error: any) {
            // If endpoint doesn't exist (404), return empty array
            if (error.response?.status === 404) {
                console.warn("Categories endpoint not found. Returning empty array.");
                return { data: [] };
            }
            throw error;
        }
    },
    createCategory: async (payload: any) => {
        const response = await apiClient.post(ENDPOINT.CATEGORIES, payload);
        return response.data;
    },

    // Brands
    getBrands: async () => {
        try {
            const response = await apiClient.get(ENDPOINT.BRANDS);
            return response.data;
        } catch (error: any) {
            // If endpoint doesn't exist (404), return empty array
            if (error.response?.status === 404) {
                console.warn("Brands endpoint not found. Returning empty array.");
                return { data: [] };
            }
            throw error;
        }
    },
    createBrand: async (payload: any) => {
        const response = await apiClient.post(ENDPOINT.BRANDS, payload);
        return response.data;
    },

    // Units
    getUnits: async () => {
        try {
            const response = await apiClient.get(ENDPOINT.UNITS);
            return response.data;
        } catch (error: any) {
            // If endpoint doesn't exist (404), return empty array
            if (error.response?.status === 404) {
                console.warn("Units endpoint not found. Returning empty array.");
                return { data: [] };
            }
            throw error;
        }
    },
    createUnit: async (payload: any) => {
        const response = await apiClient.post(ENDPOINT.UNITS, payload);
        return response.data;
    },

    // Variations
    getVariations: async () => {
        const response = await apiClient.get(ENDPOINT.VARIATIONS);
        return response.data;
    },
    createVariation: async (payload: any) => {
        const response = await apiClient.post(ENDPOINT.VARIATIONS, payload);
        return response.data;
    },

    // Sales
    getSales: async (params?: PaginationParams) => {
        const response = await apiClient.get(ENDPOINT.SALES, { params });
        return response.data;
    },
    getSaleById: async (id: string | number) => {
        const response = await apiClient.get(`${ENDPOINT.SALES}/${id}`);
        return response.data;
    },
    getSalesSummary: async (): Promise<SalesSummary> => {
        const response = await apiClient.get(`${ENDPOINT.SALES}/summary/cards`);
        return response.data?.data;
    },
    getDashboardSummary: async (): Promise<DashboardSummary> => {
        const response = await apiClient.get("/dashboard/summary-cards");
        return response.data?.data;
    },
    updateSaleStatus: async (id: string | number, status: string) => {
        const response = await apiClient.patch(`${ENDPOINT.SALES}/${id}/status`, { status });
        return response.data;
    },

    updateShippingDetails: async (id: string | number, payload: { courier: string; tracking_number: string }) => {
        const response = await apiClient.patch(`${ENDPOINT.SALES}/${id}/shipping`, payload);
        return response.data;
    },

    // Connectivity check disabled - backend hibernates on Render
    // checkConnectivity: async () => {
    //     try {
    //         const response = await apiClient.get("/");
    //         return response.status === 200;
    //     } catch (error) {
    //         console.error("Connectivity check failed:", error);
    //         return false;
    //     }
    // },
};
