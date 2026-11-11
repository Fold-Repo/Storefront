# How to Become a Meta Technology Provider (TP) for Embedded Signup

This guide walks you through the process of getting BSP/TP status from Meta, which is **required** to use the WhatsApp Embedded Signup feature.

---

## What is BSP/TP Status?

- **BSP (Business Service Provider)**: Companies that integrate WhatsApp into their products for multiple clients
- **TP (Technology Provider)**: Platforms that build WhatsApp-powered solutions for businesses

Your app (StoreFront) qualifies as a **Technology Provider** since it offers WhatsApp commerce to your merchants.

---

## Step-by-Step Application Process

### Step 1: Complete Business Verification

**This is a prerequisite — you cannot apply for TP status without it.**

1. Go to [Meta Business Suite](https://business.facebook.com) → **Settings** → **Security Center**
2. Click **Start Verification**
3. You will need:
   - Legal business name
   - Business address
   - Business phone number
   - Business website URL
   - Official business documents (one of the following):
     - Business registration certificate
     - Tax document (e.g., VAT certificate)
     - Utility bill with business name and address
4. Submit and wait for verification (usually **1-3 business days**, sometimes up to 2 weeks)

---

### Step 2: Create Your Meta App (If Not Already Done)

1. Go to [developers.facebook.com/apps](https://developers.facebook.com/apps)
2. Click **Create App** → Select **Business** type
3. Add the **WhatsApp** product to your app
4. Add the **Facebook Login for Business** product to your app

---

### Step 3: Apply for Technology Provider Status

1. Go to [Meta Partner Programs](https://www.facebook.com/business/partner-directory/search?solution_type=messaging)
2. Click **Become a Partner** or **Get Started**
3. Fill in the application form:
   - **Company Information**: Legal name, website, location
   - **Platform Description**: Describe StoreFront as an e-commerce platform that enables merchants to sell via WhatsApp
   - **Use Case**: "We provide WhatsApp Business API integration for our merchants, enabling them to connect their WhatsApp Business accounts to manage orders and customer communications"
   - **Expected Volume**: Estimate number of merchants and messages
4. Submit the application

**Alternative application method:**
- Visit [developers.facebook.com](https://developers.facebook.com) → Your App → **App Review** → **Permission and Features**
- Request the `whatsapp_business_management` permission with extended access
- In the justification, explain you are building a platform for multiple businesses

---

### Step 4: Wait for Approval

- Review typically takes **2-4 weeks**
- Meta may request additional information via email
- Keep your business email monitored

---

### Step 5: After Approval — Enable Embedded Signup

Once approved:

1. Go to your App Dashboard → **Facebook Login for Business** → **Configurations**
2. Create a new configuration with the **"WhatsApp Embedded Signup"** template
3. Copy the **Configuration ID**
4. Update your `.env.local`:
   ```env
   NEXT_PUBLIC_META_CONFIG_ID=your_new_config_id
   ```
5. In your codebase, update the flag in `app/dashboard/whatsapp/connect/page.tsx`:
   ```typescript
   // Set to true once BSP/TP status is approved by Meta
   const EMBEDDED_SIGNUP_ENABLED = true;
   ```
6. Deploy and test!

---

## What to Prepare Before Applying

| Requirement | Details |
|-------------|---------|
| Business verification | Must be completed in Meta Business Suite |
| Privacy policy URL | Published at a publicly accessible URL |
| Terms of service URL | Published at a publicly accessible URL |
| Platform description | Clear explanation of how WhatsApp is used |
| Data handling practices | How you store and process WhatsApp data |

---

## Timeline Summary

| Step | Duration |
|------|----------|
| Business Verification | 1-3 business days |
| TP Application Submission | 1 day |
| Meta Review | 2-4 weeks |
| Configuration & Testing | 1 day |
| **Total** | **~3-5 weeks** |

---

## Useful Links

- [Meta Technology Provider Signup](https://www.facebook.com/business/partner-directory/search?solution_type=messaging)
- [Business Verification Guide](https://www.facebook.com/business/help/2058515294227817)
- [Embedded Signup Documentation](https://developers.facebook.com/docs/whatsapp/embedded-signup)
- [WhatsApp BSP Overview](https://developers.facebook.com/docs/whatsapp/overview/business-accounts)
