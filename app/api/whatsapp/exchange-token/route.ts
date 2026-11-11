import { NextRequest, NextResponse } from 'next/server';

/**
 * WhatsApp Embedded Signup Token Exchange API
 * 
 * POST /api/whatsapp/exchange-token
 * 
 * This endpoint receives the authorization code from the Facebook OAuth flow
 * and exchanges it for a permanent access token via the Meta Graph API.
 * 
 * Request Body:
 * {
 *   business_id: number,
 *   token_code: string,
 *   waba_id: string,
 *   phone_number_id: string
 * }
 */

// Meta Graph API configuration
const META_GRAPH_API_URL = 'https://graph.facebook.com/v21.0';

interface ExchangeTokenRequest {
    business_id: number;
    token_code: string;
    waba_id: string;
    phone_number_id: string;
}

interface MetaTokenResponse {
    access_token: string;
    token_type: string;
    expires_in?: number;
}

interface MetaPhoneNumberResponse {
    verified_name: string;
    display_phone_number: string;
    id: string;
    quality_rating: string;
}

export async function POST(request: NextRequest) {
    try {
        const body: ExchangeTokenRequest = await request.json();

        // Validate required fields
        if (!body.token_code || !body.waba_id || !body.phone_number_id || !body.business_id) {
            return NextResponse.json(
                {
                    success: false,
                    error: 'Missing required fields: token_code, waba_id, phone_number_id, business_id'
                },
                { status: 400 }
            );
        }

        const { token_code, waba_id, phone_number_id, business_id } = body;

        // Get Meta App credentials from environment
        const metaAppId = process.env.NEXT_PUBLIC_META_APP_ID;
        const metaAppSecret = process.env.META_APP_SECRET;

        if (!metaAppId || !metaAppSecret) {
            console.error('[ExchangeToken] Missing META_APP_ID or META_APP_SECRET');
            return NextResponse.json(
                {
                    success: false,
                    error: 'Server configuration error: Meta App credentials not configured'
                },
                { status: 500 }
            );
        }

        // Step 1: Exchange the authorization code for an access token
        console.log('[ExchangeToken] Exchanging code for access token...');

        const tokenExchangeUrl = new URL(`${META_GRAPH_API_URL}/oauth/access_token`);
        tokenExchangeUrl.searchParams.set('client_id', metaAppId);
        tokenExchangeUrl.searchParams.set('client_secret', metaAppSecret);
        tokenExchangeUrl.searchParams.set('code', token_code);

        const tokenResponse = await fetch(tokenExchangeUrl.toString(), {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
            },
        });

        if (!tokenResponse.ok) {
            const errorData = await tokenResponse.json().catch(() => ({}));
            console.error('[ExchangeToken] Token exchange failed:', errorData);
            return NextResponse.json(
                {
                    success: false,
                    error: errorData.error?.message || 'Failed to exchange authorization code'
                },
                { status: 400 }
            );
        }

        const tokenData: MetaTokenResponse = await tokenResponse.json();
        const accessToken = tokenData.access_token;

        console.log('[ExchangeToken] Successfully obtained access token');

        // Step 2: Get phone number details from Meta API
        console.log('[ExchangeToken] Fetching phone number details...');

        const phoneNumberUrl = `${META_GRAPH_API_URL}/${phone_number_id}?fields=verified_name,display_phone_number,quality_rating`;

        const phoneResponse = await fetch(phoneNumberUrl, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Accept': 'application/json',
            },
        });

        let displayPhoneNumber = '';
        let verifiedName = '';

        if (phoneResponse.ok) {
            const phoneData: MetaPhoneNumberResponse = await phoneResponse.json();
            displayPhoneNumber = phoneData.display_phone_number || '';
            verifiedName = phoneData.verified_name || '';
            console.log('[ExchangeToken] Phone number details:', { displayPhoneNumber, verifiedName });
        } else {
            console.warn('[ExchangeToken] Could not fetch phone number details, continuing anyway');
        }

        // Step 3: Register the phone number for Cloud API (if not already registered)
        console.log('[ExchangeToken] Registering phone number for Cloud API...');

        const registerUrl = `${META_GRAPH_API_URL}/${phone_number_id}/register`;

        const registerResponse = await fetch(registerUrl, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                messaging_product: 'whatsapp',
                pin: '123456', // Default PIN for Cloud API registration
            }),
        });

        if (!registerResponse.ok) {
            const registerError = await registerResponse.json().catch(() => ({}));
            // Note: This might fail if already registered, which is okay
            console.warn('[ExchangeToken] Phone registration response:', registerError);
        } else {
            console.log('[ExchangeToken] Phone number registered for Cloud API');
        }

        // Step 4: Subscribe app to WABA webhooks
        console.log('[ExchangeToken] Subscribing to WABA webhooks...');

        const subscribeUrl = `${META_GRAPH_API_URL}/${waba_id}/subscribed_apps`;

        const subscribeResponse = await fetch(subscribeUrl, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
            },
        });

        if (!subscribeResponse.ok) {
            const subscribeError = await subscribeResponse.json().catch(() => ({}));
            console.warn('[ExchangeToken] Webhook subscription response:', subscribeError);
        } else {
            console.log('[ExchangeToken] Successfully subscribed to webhooks');
        }

        // Step 5: Forward to backend API to store the connection
        const backendApiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://shorp-epos-backend.onrender.com/api/v1';

        console.log('[ExchangeToken] Storing connection in backend...');

        const backendResponse = await fetch(`${backendApiUrl}/whatsapp/business/${business_id}/numbers/connect`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                // Forward auth header if present
                ...(request.headers.get('Authorization')
                    ? { 'Authorization': request.headers.get('Authorization')! }
                    : {}),
            },
            body: JSON.stringify({
                waba_id,
                phone_number_id,
                display_phone_number: displayPhoneNumber,
                access_token: accessToken,
                verified_name: verifiedName,
                connection_type: 'embedded_signup',
            }),
        });

        if (!backendResponse.ok) {
            const backendError = await backendResponse.json().catch(() => ({}));
            console.error('[ExchangeToken] Backend storage failed:', backendError);
            return NextResponse.json(
                {
                    success: false,
                    error: backendError.message || 'Failed to store WhatsApp connection'
                },
                { status: backendResponse.status }
            );
        }

        const backendData = await backendResponse.json();
        console.log('[ExchangeToken] Connection stored successfully');

        // Return success response
        return NextResponse.json({
            success: true,
            message: 'WhatsApp number connected successfully',
            data: backendData.data || {
                waba_id,
                phone_number_id,
                display_phone_number: displayPhoneNumber,
                verified_name: verifiedName,
                status: 'connected',
            },
        });

    } catch (error) {
        console.error('[ExchangeToken] Unexpected error:', error);
        return NextResponse.json(
            {
                success: false,
                error: error instanceof Error ? error.message : 'An unexpected error occurred'
            },
            { status: 500 }
        );
    }
}
