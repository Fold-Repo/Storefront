# Meta Credentials Setup Guide for WhatsApp Embedded Signup

This guide walks you through getting the required Meta/Facebook credentials for the WhatsApp Business API OAuth integration.

## Required Credentials

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_META_APP_ID` | Your Meta App ID |
| `NEXT_PUBLIC_META_CONFIG_ID` | Facebook Login for Business Configuration ID |
| `META_APP_SECRET` | Your Meta App Secret (server-side only) |

---

## Step-by-Step Instructions

### Step 1: Create or Access Your Meta Developer Account

1. Go to **[developers.facebook.com](https://developers.facebook.com)**
2. Click **"Get Started"** or **"My Apps"** if you already have an account
3. Complete your developer registration if needed

---

### Step 2: Create a Meta App

1. Click **"Create App"**
2. Select **"Business"** as the app type
3. Enter your app name (e.g., "StoreFront WhatsApp Integration")
4. Select your Business Portfolio (or create one)
5. Click **"Create App"**

---

### Step 3: Get Your App ID and App Secret

1. In your Meta App Dashboard, go to **Settings → Basic**
2. Copy your **App ID** → This is your `NEXT_PUBLIC_META_APP_ID`
3. Click **"Show"** next to App Secret, enter your password
4. Copy the **App Secret** → This is your `META_APP_SECRET`

> ⚠️ **Security Warning**: Never expose your App Secret in client-side code!

---

### Step 4: Add WhatsApp Product

1. In your App Dashboard, click **"Add Product"** in the left sidebar
2. Find **"WhatsApp"** and click **"Set Up"**
3. Follow the prompts to connect your WhatsApp Business Account (or create one)

---

### Step 5: Configure Facebook Login for Business

1. In your App Dashboard, click **"Add Product"**
2. Find **"Facebook Login for Business"** and click **"Set Up"**
3. In the Facebook Login settings, go to **"Configurations"**

---

### Step 6: Create Embedded Signup Configuration

1. Click **"Create Configuration"**
2. Select the template: **"WhatsApp Embedded Signup Configuration With 60 Expiration Token"**
3. Give it a name (e.g., "WhatsApp Embedded Signup")
4. Under **"Permissions"**, ensure these are selected:
   - `whatsapp_business_management`
   - `whatsapp_business_messaging`
5. Click **"Create"**
6. Copy the **Configuration ID** → This is your `NEXT_PUBLIC_META_CONFIG_ID`

---

### Step 7: Configure Allowed Domains

1. In your Facebook Login for Business configuration
2. Add your domains under **"Allowed Domains"**:
   ```
   https://your-production-domain.com
   http://localhost:3000 (for development)
   ```
3. Save changes

---

### Step 8: Complete Business Verification (Required for Production)

For production use, you must verify your business:

1. Go to **[business.facebook.com](https://business.facebook.com)**
2. Navigate to **Security Center → Business Verification**
3. Complete the verification process (requires business documents)

> 📝 **Note**: You can test in development mode without verification, but messages will be limited.

---

### Step 9: Update Your Environment Variables

Add to your `.env.local`:

```env
# Meta/Facebook WhatsApp Integration
NEXT_PUBLIC_META_APP_ID=123456789012345
NEXT_PUBLIC_META_CONFIG_ID=987654321098765
META_APP_SECRET=abc123def456...
```

---

## Finding Your Credentials (Quick Reference)

| Credential | Location |
|------------|----------|
| **App ID** | App Dashboard → Settings → Basic → App ID |
| **App Secret** | App Dashboard → Settings → Basic → App Secret (click Show) |
| **Config ID** | App Dashboard → Facebook Login for Business → Configurations → Your Config |

---

## Troubleshooting

### "Meta App not configured" Error
- Verify `NEXT_PUBLIC_META_APP_ID` and `NEXT_PUBLIC_META_CONFIG_ID` are set
- Restart your dev server after changing `.env.local`

### OAuth Popup Blocked
- Ensure your domain is in the **Allowed Domains** list
- Check browser popup blocker settings

### "App Not Set Up" Error
- Complete the WhatsApp product setup
- Ensure Business Verification is complete (for production)

### Token Exchange Fails
- Verify `META_APP_SECRET` is correct
- Check server logs for detailed error messages

---

## Useful Links

- [Meta Developer Dashboard](https://developers.facebook.com/apps/)
- [WhatsApp Business API Docs](https://developers.facebook.com/docs/whatsapp)
- [Embedded Signup Documentation](https://developers.facebook.com/docs/whatsapp/embedded-signup)
- [Meta Business Manager](https://business.facebook.com)
