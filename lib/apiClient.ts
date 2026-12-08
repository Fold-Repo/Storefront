import { API_BASE_URL } from "@/constants";
import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { getCookie } from "@/utils/cookies";
import { AUTH_TOKEN_KEY } from "@/types";

// Flag to prevent multiple simultaneous refresh attempts
let isRefreshing = false;
let failedQueue: Array<{
    resolve: (value?: any) => void;
    reject: (error?: any) => void;
}> = [];

const baseURL = API_BASE_URL;

const apiClient = axios.create({
    baseURL,
    timeout: 30000, // 30 seconds timeout
    headers: {
        "Content-Type": "application/json",
    },
});

export const client = axios.create({
    baseURL,
    timeout: 30000, // 30 seconds timeout
    headers: {
        "Content-Type": "application/json",
    },
});

apiClient.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
        // Try to get token from cookie first, then localStorage
        let token = getCookie(AUTH_TOKEN_KEY);

        if (!token && typeof window !== "undefined") {
            token = localStorage.getItem("auth_token");
        }

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        // Log request in development
        if (process.env.NODE_ENV === "development") {
             
            console.log(`[API Request] ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
        }

        return config;
    },
    (error: AxiosError) => Promise.reject(error)
);

// Add request interceptor to client as well
client.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
        // Try to get token from cookie first, then localStorage
        let token = getCookie(AUTH_TOKEN_KEY);

        if (!token && typeof window !== "undefined") {
            token = localStorage.getItem("auth_token");
        }

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        return config;
    },
    (error: AxiosError) => Promise.reject(error)
);

const responseInterceptor = async (error: AxiosError) => {
    // Log error in development with more details
    if (process.env.NODE_ENV === "development") {
        const errorDetails: any = {
            status: error.response?.status,
            statusText: error.response?.statusText,
            url: error.config?.url ?? "unknown",
            baseURL: error.config?.baseURL ?? "unknown",
            message: error.message,
            code: error.code,
        };
        
        // Add response data if available
        if (error.response?.data) {
            errorDetails.responseData = error.response.data;
        }
        
         
        console.error("[API Error]", errorDetails);
    }

    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status === 401) {
        // Don't redirect if we're already on the signin page (prevents redirect loop)
        const currentPath = typeof window !== "undefined" ? window.location.pathname : "/";
        if (currentPath === "/signin" || currentPath.startsWith("/signin")) {
            // Already on signin page, don't redirect - let the login form handle the error
            return Promise.reject(error);
        }

        // Don't redirect for login/signup/refresh endpoints - let them handle their own errors
        const requestUrl = originalRequest?.url || "";
        if (
            requestUrl.includes("/auth/login") ||
            requestUrl.includes("/auth/signup") ||
            requestUrl.includes("/auth/google") ||
            requestUrl.includes("/auth/refresh-token")
        ) {
            // Let the auth functions handle the error
            return Promise.reject(error);
        }

        // If this is a retry after refresh, or refresh is in progress, handle accordingly
        if (originalRequest?._retry) {
            // Already retried, refresh token must be invalid - logout
            const { logout } = await import('@/utils');
            await logout();
            const callbackUrl = currentPath || "/";
            if (typeof window !== "undefined") {
                window.location.href = `/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`;
            }
            return Promise.reject(error);
        }

        // Try to refresh token
        if (isRefreshing) {
            // If refresh is already in progress, queue this request
            return new Promise((resolve, reject) => {
                failedQueue.push({ resolve, reject });
            })
                .then((token) => {
                    if (originalRequest) {
                        if (originalRequest.headers) {
                            originalRequest.headers.Authorization = `Bearer ${token}`;
                        }
                        return apiClient(originalRequest);
                    }
                })
                .catch((err) => {
                    return Promise.reject(err);
                });
        }

        // Get refresh token from localStorage
        const refreshTokenValue = typeof window !== "undefined"
            ? localStorage.getItem("refresh_token")
            : null;

        if (!refreshTokenValue) {
            // No refresh token available, logout
            const { logout } = await import('@/utils');
            await logout();
            const callbackUrl = currentPath || "/";
            if (typeof window !== "undefined") {
                window.location.href = `/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`;
            }
            return Promise.reject(error);
        }

        // Start refresh process
        isRefreshing = true;

        try {
            const { refreshToken: refreshTokenFn } = await import('@/services/auth');
            const refreshResponse = await refreshTokenFn({ refreshToken: refreshTokenValue });

            // Extract new token - handle different response structures
            const newToken = refreshResponse.token || refreshResponse.data?.token || refreshResponse.data?.data?.token;

            if (!newToken) {
                throw new Error("No new token received");
            }

            // Process queued requests
            failedQueue.forEach(({ resolve }) => {
                resolve(newToken);
            });
            failedQueue = [];

            // Retry original request with new token
            if (originalRequest) {
                originalRequest._retry = true;
                if (originalRequest.headers) {
                    originalRequest.headers.Authorization = `Bearer ${newToken}`;
                }
                return apiClient(originalRequest);
            }

            return Promise.reject(error);
        } catch (refreshError) {
            // Refresh failed, clear auth and logout
            failedQueue.forEach(({ reject }) => {
                reject(refreshError);
            });
            failedQueue = [];

            const { logout } = await import('@/utils');
            await logout();
            const callbackUrl = typeof window !== "undefined" ? window.location.pathname : "/";
            if (typeof window !== "undefined") {
                window.location.href = `/signin?callbackUrl=${encodeURIComponent(callbackUrl)}`;
            }
            return Promise.reject(refreshError);
        } finally {
            isRefreshing = false;
        }
    }

    // Handle 503 Service Unavailable
    if (error.response?.status === 503) {
        const customError = new Error(
            "Service temporarily unavailable. The server is currently down or overloaded. Please try again in a few moments."
        ) as any;
        customError.is503 = true;
        customError.originalError = error;
        return Promise.reject(customError);
    }

    // Handle timeout errors
    if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        const customError = new Error(
            "Request timeout. The server is taking too long to respond. Please check your connection and try again."
        ) as any;
        customError.isTimeout = true;
        customError.originalError = error;
        return Promise.reject(customError);
    }

    // Handle network errors (connection refused, DNS errors, etc.)
    if (
        error.code === 'ECONNREFUSED' ||
        error.code === 'ENOTFOUND' ||
        error.code === 'ERR_NETWORK' ||
        error.message?.includes('Network Error') ||
        error.message?.includes('getaddrinfo ENOTFOUND') ||
        error.message?.includes('connect ECONNREFUSED')
    ) {
        const customError = new Error(
            "Unable to connect to the server. Please check your internet connection and ensure the API server is running."
        ) as any;
        customError.isNetworkError = true;
        customError.originalError = error;
        return Promise.reject(customError);
    }

    // Helper function to safely extract error message from response data
    const getErrorMessage = (data: unknown, defaultMessage: string): string => {
        if (data && typeof data === 'object') {
            const errorData = data as Record<string, unknown>;
            if (typeof errorData.message === 'string') {
                return errorData.message;
            }
            if (typeof errorData.error === 'string') {
                return errorData.error;
            }
        }
        return defaultMessage;
    };

    // Handle 500 Internal Server Error
    if (error.response?.status === 500) {
        const customError = new Error(
            getErrorMessage(
                error.response.data,
                "Internal server error. Please try again later or contact support if the problem persists."
            )
        ) as any;
        customError.is500 = true;
        customError.originalError = error;
        return Promise.reject(customError);
    }

    // Handle 404 Not Found
    if (error.response?.status === 404) {
        const customError = new Error(
            getErrorMessage(
                error.response.data,
                "The requested resource was not found."
            )
        ) as any;
        customError.is404 = true;
        customError.originalError = error;
        return Promise.reject(customError);
    }

    // Handle 400 Bad Request
    if (error.response?.status === 400) {
        const customError = new Error(
            getErrorMessage(
                error.response.data,
                "Invalid request. Please check your input and try again."
            )
        ) as any;
        customError.is400 = true;
        customError.originalError = error;
        return Promise.reject(customError);
    }

    // Handle 429 Too Many Requests (rate limiting)
    if (error.response?.status === 429) {
        const customError = new Error(
            getErrorMessage(
                error.response.data,
                "Too many requests. Please wait a moment and try again."
            )
        ) as any;
        customError.is429 = true;
        customError.originalError = error;
        return Promise.reject(customError);
    }

    // Handle 502 Bad Gateway
    if (error.response?.status === 502) {
        const customError = new Error(
            "Bad gateway. The server received an invalid response. Please try again later."
        ) as any;
        customError.is502 = true;
        customError.originalError = error;
        return Promise.reject(customError);
    }

    // Handle 504 Gateway Timeout
    if (error.response?.status === 504) {
        const customError = new Error(
            "Gateway timeout. The server took too long to respond. Please try again."
        ) as any;
        customError.is504 = true;
        customError.originalError = error;
        return Promise.reject(customError);
    }

    // For other errors, try to extract a meaningful message
    if (error.response?.data) {
        const errorMessage = getErrorMessage(
            error.response.data,
            error.message || "An unexpected error occurred. Please try again."
        );
        const customError = new Error(errorMessage) as any;
        customError.originalError = error;
        customError.status = error.response.status;
        return Promise.reject(customError);
    }

    return Promise.reject(error);
};

/**
 * Keeps the API's HTTP status and per-field validation messages on the Error that
 * responseInterceptor rejects with, so forms can mark the fields that failed
 * (read them with fieldErrorsOf from lib/apiErrors).
 */
const rejectWithDetails = (error: AxiosError) =>
    responseInterceptor(error).catch((rejected: unknown) => {
        const data = error.response?.data as { fields?: unknown } | undefined;
        if (rejected && typeof rejected === "object") {
            const target = rejected as { status?: number; fields?: unknown };
            if (target.status === undefined && error.response?.status) target.status = error.response.status;
            if (target.fields === undefined && data?.fields && typeof data.fields === "object") target.fields = data.fields;
        }
        throw rejected;
    });

apiClient.interceptors.response.use((response) => response, rejectWithDetails);
client.interceptors.response.use((response) => response, rejectWithDetails);

export default apiClient;
