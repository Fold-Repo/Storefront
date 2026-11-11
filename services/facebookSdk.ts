/**
 * Facebook SDK Service for Meta Embedded Signup (WhatsApp Business API)
 * 
 * This service handles loading the Facebook JavaScript SDK and provides
 * utilities for the WhatsApp Embedded Signup OAuth flow.
 */

// Facebook SDK types
declare global {
  interface Window {
    fbAsyncInit: () => void;
    FB: {
      init: (params: {
        appId: string;
        cookie?: boolean;
        xfbml?: boolean;
        version: string;
      }) => void;
      login: (
        callback: (response: FacebookLoginResponse) => void,
        options: FacebookLoginOptions
      ) => void;
      getLoginStatus: (callback: (response: FacebookLoginResponse) => void) => void;
      logout: (callback: () => void) => void;
    };
  }
}

interface FacebookLoginOptions {
  config_id: string;
  response_type: string;
  override_default_response_type: boolean;
  extras?: {
    feature?: string;
    version?: number;
    sessionInfoVersion?: number;
    setup?: Record<string, unknown>;
  };
}

interface FacebookLoginResponse {
  status: 'connected' | 'not_authorized' | 'unknown';
  authResponse?: {
    accessToken: string;
    code?: string;
    expiresIn: number;
    signedRequest: string;
    userID: string;
  };
}

interface WhatsAppSignupResponse {
  wabaId: string;
  phoneNumberId: string;
  tokenCode: string;
}

// SDK state
let sdkLoaded = false;
let sdkLoading = false;
let loadPromise: Promise<void> | null = null;

/**
 * Get Meta App configuration from environment variables
 */
const getMetaConfig = () => {
  const appId = process.env.NEXT_PUBLIC_META_APP_ID;
  const configId = process.env.NEXT_PUBLIC_META_CONFIG_ID;

  if (!appId) {
    throw new Error('NEXT_PUBLIC_META_APP_ID is not configured');
  }
  if (!configId) {
    throw new Error('NEXT_PUBLIC_META_CONFIG_ID is not configured');
  }

  return { appId, configId };
};

/**
 * Load the Facebook JavaScript SDK
 * Returns a promise that resolves when the SDK is ready
 */
export const loadFacebookSdk = (): Promise<void> => {
  // Return existing promise if already loading
  if (loadPromise) {
    return loadPromise;
  }

  // Already loaded
  if (sdkLoaded && window.FB) {
    return Promise.resolve();
  }

  loadPromise = new Promise((resolve, reject) => {
    try {
      const { appId } = getMetaConfig();

      // Set up the async init callback
      window.fbAsyncInit = () => {
        window.FB.init({
          appId,
          cookie: true,
          xfbml: true,
          version: 'v21.0', // Use latest stable version
        });

        sdkLoaded = true;
        sdkLoading = false;
        console.log('[FacebookSDK] Initialized successfully');
        resolve();
      };

      // Check if SDK script already exists
      if (document.getElementById('facebook-jssdk')) {
        if (window.FB) {
          sdkLoaded = true;
          resolve();
        }
        return;
      }

      // Load the SDK script
      sdkLoading = true;
      const script = document.createElement('script');
      script.id = 'facebook-jssdk';
      script.src = 'https://connect.facebook.net/en_US/sdk.js';
      script.async = true;
      script.defer = true;
      script.crossOrigin = 'anonymous';

      script.onerror = () => {
        sdkLoading = false;
        loadPromise = null;
        reject(new Error('Failed to load Facebook SDK'));
      };

      // Insert before first script element
      const firstScript = document.getElementsByTagName('script')[0];
      firstScript.parentNode?.insertBefore(script, firstScript);
    } catch (error) {
      sdkLoading = false;
      loadPromise = null;
      reject(error);
    }
  });

  return loadPromise;
};

/**
 * Check if the Facebook SDK is loaded and ready
 */
export const isFacebookSdkReady = (): boolean => {
  return sdkLoaded && !!window.FB;
};

/**
 * Launch the WhatsApp Business Embedded Signup flow
 * 
 * This opens the Facebook OAuth popup with WhatsApp configuration
 * and returns the necessary credentials to connect the number.
 */
export const launchWhatsAppSignup = (): Promise<WhatsAppSignupResponse> => {
  return new Promise(async (resolve, reject) => {
    try {
      // Ensure SDK is loaded
      await loadFacebookSdk();

      const { configId } = getMetaConfig();

      // Launch Facebook Login with WhatsApp Embedded Signup configuration
      window.FB.login(
        (response: FacebookLoginResponse) => {
          if (response.status === 'connected' && response.authResponse) {
            console.log('[FacebookSDK] Login successful');

            // The code contains the exchangeable token
            if (response.authResponse.code) {
              // In the Embedded Signup flow, Meta passes back additional data
              // through the session info callback. For now, we'll extract from the response.
              // The actual WABA ID and Phone Number ID are passed via a callback mechanism
              // that we'll handle through the sessionInfoListener
              resolve({
                wabaId: '', // Will be filled by sessionInfoListener
                phoneNumberId: '', // Will be filled by sessionInfoListener
                tokenCode: response.authResponse.code,
              });
            } else {
              reject(new Error('No authorization code received from Facebook'));
            }
          } else {
            console.log('[FacebookSDK] Login cancelled or failed:', response.status);
            const statusMessages: Record<string, string> = {
              'unknown': 'Facebook login was cancelled or the popup was closed. If the popup didn\'t appear, check that your Meta App is in Live mode and localhost is added as an allowed domain in Facebook Login settings.',
              'not_authorized': 'You have not authorized this app. Please try again and grant the required permissions.',
            };
            const message = statusMessages[response.status] || `Facebook login failed with status: ${response.status}`;
            reject(new Error(message));
          }
        },
        {
          config_id: configId,
          response_type: 'code',
          override_default_response_type: true,
          extras: {
            feature: 'whatsapp_embedded_signup',
            version: 2,
            sessionInfoVersion: 3,
          },
        }
      );
    } catch (error) {
      reject(error);
    }
  });
};

/**
 * Session info listener type for WhatsApp Embedded Signup
 * This callback receives the WABA ID and Phone Number ID after successful signup
 */
export type SessionInfoListener = (data: {
  waba_id: string;
  phone_number_id: string;
}) => void;

// Global session info storage
let pendingSessionInfo: { waba_id: string; phone_number_id: string } | null = null;
let sessionInfoCallback: SessionInfoListener | null = null;

/**
 * Set up the session info listener for Embedded Signup
 * This must be called before launching the signup flow
 */
export const setupSessionInfoListener = (callback: SessionInfoListener): void => {
  sessionInfoCallback = callback;

  // Set up the global message listener for session info from Facebook
  if (typeof window !== 'undefined') {
    window.addEventListener('message', handleSessionInfoMessage);
  }
};

/**
 * Clean up the session info listener
 */
export const cleanupSessionInfoListener = (): void => {
  sessionInfoCallback = null;
  pendingSessionInfo = null;
  if (typeof window !== 'undefined') {
    window.removeEventListener('message', handleSessionInfoMessage);
  }
};

/**
 * Handle incoming messages from Facebook popup
 */
const handleSessionInfoMessage = (event: MessageEvent) => {
  // Verify origin is from Facebook
  if (!event.origin.includes('facebook.com')) {
    return;
  }

  try {
    const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;

    // Check for WhatsApp Embedded Signup session info
    if (data.type === 'WA_EMBEDDED_SIGNUP' && data.data) {
      const sessionInfo = {
        waba_id: data.data.waba_id || data.data.wabaId,
        phone_number_id: data.data.phone_number_id || data.data.phoneNumberId,
      };

      console.log('[FacebookSDK] Received session info:', sessionInfo);

      if (sessionInfoCallback) {
        sessionInfoCallback(sessionInfo);
      } else {
        // Store for later retrieval
        pendingSessionInfo = sessionInfo;
      }
    }
  } catch {
    // Not a JSON message or not relevant, ignore
  }
};

/**
 * Get any pending session info that was received before callback was set
 */
export const getPendingSessionInfo = (): { waba_id: string; phone_number_id: string } | null => {
  const info = pendingSessionInfo;
  pendingSessionInfo = null;
  return info;
};

/**
 * Full WhatsApp Embedded Signup flow
 * Combines the login and session info handling
 */
export const performWhatsAppSignup = async (): Promise<{
  wabaId: string;
  phoneNumberId: string;
  tokenCode: string;
}> => {
  return new Promise(async (resolve, reject) => {
    let sessionInfo: { waba_id: string; phone_number_id: string } | null = null;
    let loginResponse: WhatsAppSignupResponse | null = null;

    // Set up listener for session info
    setupSessionInfoListener((info) => {
      sessionInfo = info;
      tryResolve();
    });

    const tryResolve = () => {
      if (sessionInfo && loginResponse) {
        cleanupSessionInfoListener();
        resolve({
          wabaId: sessionInfo.waba_id,
          phoneNumberId: sessionInfo.phone_number_id,
          tokenCode: loginResponse.tokenCode,
        });
      }
    };

    try {
      loginResponse = await launchWhatsAppSignup();

      // Check if we already have session info
      const pending = getPendingSessionInfo();
      if (pending) {
        sessionInfo = pending;
      }

      tryResolve();

      // Set a timeout in case session info doesn't arrive
      setTimeout(() => {
        if (!sessionInfo) {
          cleanupSessionInfoListener();
          reject(new Error('Timeout waiting for WhatsApp account information'));
        }
      }, 30000); // 30 second timeout
    } catch (error) {
      cleanupSessionInfoListener();
      reject(error);
    }
  });
};

export default {
  loadFacebookSdk,
  isFacebookSdkReady,
  launchWhatsAppSignup,
  performWhatsAppSignup,
  setupSessionInfoListener,
  cleanupSessionInfoListener,
};
