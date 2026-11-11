# CORS Configuration Guide

## Overview

CORS (Cross-Origin Resource Sharing) must be configured on the **backend server** to allow the frontend to make API requests. This document explains what needs to be configured on your backend API server.

## Backend API URL

**Base URL**: `https://shorp-epos-backend.onrender.com/api/v1`

## Required CORS Configuration

Your backend server needs to allow requests from your frontend origin. Here's what needs to be configured:

### 1. Allowed Origins

The backend must allow requests from your frontend domain(s). Common configurations:

**For Development:**
- `http://localhost:3000`
- `http://localhost:3001`
- `http://127.0.0.1:3000`

**For Production:**
- Your production frontend domain (e.g., `https://yourdomain.com`)

**For All Environments (if needed):**
- `*` (allows all origins - **not recommended for production**)

### 2. Allowed Methods

The backend must allow these HTTP methods:
- `GET`
- `POST`
- `PUT` (if used)
- `DELETE` (if used)
- `PATCH` (if used)
- `OPTIONS` (required for CORS preflight requests)

### 3. Allowed Headers

The backend must allow these headers:
- `Content-Type`
- `Accept`
- `Authorization` (if using authentication tokens)

### 4. Example Backend Configurations

#### Express.js (using `cors` middleware)

```javascript
const cors = require('cors');

const corsOptions = {
  origin: [
    'http://localhost:3000',
    'http://localhost:3001',
    'https://your-production-domain.com'
  ],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Accept', 'Authorization'],
  credentials: false, // Set to true if you need to send cookies
};

app.use(cors(corsOptions));
```

#### FastAPI (Python)

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "https://your-production-domain.com"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

#### Django (Python)

```python
# settings.py
CORS_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://localhost:3001",
    "https://your-production-domain.com",
]

CORS_ALLOW_METHODS = [
    'DELETE',
    'GET',
    'OPTIONS',
    'PATCH',
    'POST',
    'PUT',
]

CORS_ALLOW_HEADERS = [
    'accept',
    'accept-encoding',
    'authorization',
    'content-type',
    'dnt',
    'origin',
    'user-agent',
    'x-csrftoken',
    'x-requested-with',
]
```

#### NestJS (TypeScript)

```typescript
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  app.enableCors({
    origin: [
      'http://localhost:3000',
      'http://localhost:3001',
      'https://your-production-domain.com'
    ],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept', 'Authorization'],
    credentials: false,
  });
  
  await app.listen(3000);
}
bootstrap();
```

## Frontend Configuration

The frontend has been configured to:
- Explicitly use `mode: "cors"` in all fetch requests
- Handle CORS errors with clear error messages
- Not send credentials unless needed (`credentials: "omit"`)

## Testing CORS

### Check if CORS is enabled:

1. Open your browser's Developer Tools (F12)
2. Go to the Network tab
3. Make a request (e.g., signup)
4. Check the response headers for:
   - `Access-Control-Allow-Origin`
   - `Access-Control-Allow-Methods`
   - `Access-Control-Allow-Headers`

### Common CORS Errors:

1. **"Failed to fetch"** or **"Network error"**
   - Usually indicates CORS is not configured or the origin is not allowed

2. **"CORS policy: No 'Access-Control-Allow-Origin' header"**
   - The backend is not sending the required CORS headers

3. **"CORS policy: Method X is not allowed"**
   - The HTTP method is not in the allowed methods list

4. **"CORS policy: Request header field X is not allowed"**
   - A header is not in the allowed headers list

## API Endpoints

The following endpoints need CORS enabled:

1. `POST /api/v1/auth/signup` - User signup
2. `POST /api/v1/auth/login` - User login
3. `POST /api/v1/uploads/multiple` - File upload

## Next Steps

1. **Update your backend server** with the CORS configuration above
2. **Restart your backend server** after making changes
3. **Test the frontend** - try signing up or logging in
4. **Check browser console** - look for any CORS-related errors
5. **Check Network tab** - verify CORS headers are present in responses

## Support

If you continue to experience CORS issues after configuring the backend:

1. Verify the backend server is running and accessible
2. Check that CORS middleware is properly configured
3. Ensure your frontend origin is in the allowed origins list
4. Check browser console and Network tab for specific error messages
5. Verify the API URL is correct: `https://shorp-epos-backend.onrender.com/api/v1`
