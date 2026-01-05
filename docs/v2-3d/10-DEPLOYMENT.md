# 10 - Deployment

## Overview

This document covers hosting, performance optimization, CDN configuration, and cost considerations for deploying the Sentence-Walker 3D experience.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                         CDN                                  │
│                    (Cloudflare/Vercel)                       │
└─────────────────────────────────────────────────────────────┘
                              │
          ┌───────────────────┼───────────────────┐
          │                   │                   │
          ▼                   ▼                   ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│  Static Assets  │  │   API Server    │  │  WebSocket      │
│  (Client Build) │  │   (Express)     │  │  (Socket.io)    │
│                 │  │                 │  │                 │
│  Vercel/        │  │  Railway/       │  │  Railway/       │
│  Cloudflare     │  │  Render/Fly     │  │  Render/Fly     │
│  Pages          │  │                 │  │                 │
└─────────────────┘  └────────┬────────┘  └─────────────────┘
                              │
                    ┌─────────┴─────────┐
                    │                   │
                    ▼                   ▼
            ┌─────────────┐     ┌─────────────┐
            │   Redis     │     │  Postgres/  │
            │  (Cache)    │     │  MongoDB    │
            │             │     │  (Optional) │
            └─────────────┘     └─────────────┘
```

---

## Hosting Options

### Client (Static)

| Provider | Pros | Cons | Cost |
|----------|------|------|------|
| **Vercel** | Easy deploy, great DX, edge network | Bandwidth limits on free | Free → $20/mo |
| **Cloudflare Pages** | Unlimited bandwidth, edge | Slightly more setup | Free |
| **Netlify** | Easy deploy, forms | Bandwidth limits | Free → $19/mo |
| **GitHub Pages** | Free, simple | No serverless functions | Free |

**Recommendation**: Vercel for ease, Cloudflare Pages for scale.

### Server (API + WebSocket)

| Provider | Pros | Cons | Cost |
|----------|------|------|------|
| **Railway** | Easy deploy, auto-scaling | Can get expensive | $5/mo → usage |
| **Render** | Free tier, simple | Cold starts on free | Free → $7/mo |
| **Fly.io** | Edge deployment, WebSocket support | More complex | $0 → usage |
| **DigitalOcean App Platform** | Predictable pricing | Less auto-scaling | $5/mo |

**Recommendation**: Railway for quick start, Fly.io for WebSocket performance.

### Database/Cache

| Service | Use Case | Cost |
|---------|----------|------|
| **Upstash Redis** | Caching, rate limiting | Free tier available |
| **PlanetScale** | MySQL, serverless | Free tier available |
| **MongoDB Atlas** | Document storage | Free tier available |
| **Supabase** | Postgres + Auth | Free tier available |

---

## Client Deployment

### Vercel Configuration
```json
// vercel.json
{
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "framework": "vite",
  "rewrites": [
    { "source": "/(.*)", "destination": "/" }
  ],
  "headers": [
    {
      "source": "/assets/(.*)",
      "headers": [
        { "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }
      ]
    }
  ]
}
```

### Cloudflare Pages
```toml
# wrangler.toml
name = "sentence-walker"
compatibility_date = "2024-01-01"

[site]
bucket = "./dist"

[[redirects]]
from = "/*"
to = "/index.html"
status = 200
```

### Environment Variables
```bash
# Client (.env.production)
VITE_API_URL=https://api.sentence-walker.com
VITE_WS_URL=wss://ws.sentence-walker.com
```

---

## Server Deployment

### Railway
```json
// railway.json
{
  "build": {
    "builder": "NIXPACKS"
  },
  "deploy": {
    "startCommand": "npm start",
    "healthcheckPath": "/health",
    "restartPolicyType": "ON_FAILURE"
  }
}
```

### Docker (For any provider)
```dockerfile
# Dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY dist ./dist

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["node", "dist/index.js"]
```

### Environment Variables
```bash
# Server (.env.production)
NODE_ENV=production
PORT=3000
OPENAI_API_KEY=sk-...
CORS_ORIGIN=https://sentence-walker.com
REDIS_URL=redis://...
```

---

## Performance Optimization

### Asset Optimization

#### Bundle Splitting
```typescript
// vite.config.ts
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'three': ['three'],
          'react-three': ['@react-three/fiber', '@react-three/drei'],
          'vendor': ['react', 'react-dom', 'zustand'],
        },
      },
    },
  },
});
```

#### 3D Asset Compression
```bash
# Compress GLTF models
npx gltf-pipeline -i model.gltf -o model.glb --draco.compressionLevel 10

# Compress textures
npx squoosh-cli --webp auto assets/textures/*.png
```

#### Audio Compression
```bash
# Convert to optimal web format
ffmpeg -i ambient.wav -c:a libopus -b:a 64k ambient.webm
ffmpeg -i sfx.wav -c:a libmp3lame -b:a 96k sfx.mp3
```

### Loading Strategy

#### Progressive Loading
```tsx
function ProgressiveLoader() {
  const [phase, setPhase] = useState<'essential' | 'secondary' | 'complete'>('essential');

  useEffect(() => {
    // Load essential assets first
    Promise.all([
      loadPlayerModel(),
      loadCoreTextures(),
    ]).then(() => {
      setPhase('secondary');

      // Then load secondary assets
      Promise.all([
        loadAllRegionAssets(),
        loadAudioAssets(),
      ]).then(() => {
        setPhase('complete');
      });
    });
  }, []);

  return (
    <Suspense fallback={<LoadingScreen phase={phase} />}>
      <World />
    </Suspense>
  );
}
```

#### Lazy Loading Regions
```tsx
const RegionEmber = lazy(() => import('./regions/Ember'));
const RegionStillPool = lazy(() => import('./regions/StillPool'));

function World() {
  const currentRegion = useWorldStore(s => s.currentRegionId);

  return (
    <Suspense fallback={<RegionLoading />}>
      {currentRegion === 'ember' && <RegionEmber />}
      {currentRegion === 'stillPool' && <RegionStillPool />}
    </Suspense>
  );
}
```

### 3D Performance

#### Level of Detail
```tsx
import { Detailed } from '@react-three/drei';

function OptimizedWord({ word }: { word: Word3D }) {
  return (
    <Detailed distances={[0, 15, 30]}>
      {/* Close: Full quality */}
      <Text fontSize={0.5} font="/fonts/main.woff">{word.text}</Text>

      {/* Medium: Simpler */}
      <Text fontSize={0.5}>{word.text}</Text>

      {/* Far: Just a point */}
      <points>
        <pointsMaterial size={5} color="#ffffff" />
      </points>
    </Detailed>
  );
}
```

#### Instancing
```tsx
function WordInstances({ words }: { words: Word3D[] }) {
  return (
    <Instances limit={500}>
      <sphereGeometry args={[0.1]} />
      <meshBasicMaterial />
      {words.map(word => (
        <Instance
          key={word.id}
          position={word.position}
          color={word.color}
        />
      ))}
    </Instances>
  );
}
```

#### Frustum Culling
```typescript
// Built into Three.js, but ensure it's enabled
mesh.frustumCulled = true;
```

---

## CDN Configuration

### Cloudflare
```javascript
// Custom caching rules (Cloudflare Workers)
addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request));
});

async function handleRequest(request) {
  const url = new URL(request.url);

  // Cache static assets aggressively
  if (url.pathname.startsWith('/assets/')) {
    const response = await fetch(request);
    const newResponse = new Response(response.body, response);
    newResponse.headers.set('Cache-Control', 'public, max-age=31536000');
    return newResponse;
  }

  // Don't cache API calls
  if (url.pathname.startsWith('/api/')) {
    return fetch(request);
  }

  return fetch(request);
}
```

### Asset Prefetching
```html
<!-- In index.html -->
<link rel="preload" href="/fonts/CormorantGaramond.woff2" as="font" crossorigin>
<link rel="preload" href="/textures/ground.webp" as="image">
<link rel="prefetch" href="/audio/ambient/threshold.mp3">
```

---

## API Rate Limiting

### Server-side
```typescript
import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';

const limiter = rateLimit({
  store: new RedisStore({
    sendCommand: (...args) => redis.sendCommand(args),
  }),
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 requests per minute
  message: { error: 'Too many requests' },
});

// Apply to LLM endpoints (expensive)
app.use('/api/seed-words', limiter);
app.use('/api/generate-canvas', limiter);
```

### Client-side Throttling
```typescript
const throttledFetch = throttle(async (endpoint: string, body: object) => {
  return fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}, 1000); // Max 1 request per second
```

---

## Monitoring

### Health Checks
```typescript
// server/src/routes/health.ts
router.get('/health', async (req, res) => {
  const checks = {
    server: true,
    redis: false,
    openai: false,
  };

  try {
    await redis.ping();
    checks.redis = true;
  } catch (e) {
    console.error('Redis health check failed:', e);
  }

  try {
    await openai.models.list();
    checks.openai = true;
  } catch (e) {
    console.error('OpenAI health check failed:', e);
  }

  const healthy = Object.values(checks).every(Boolean);

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'healthy' : 'degraded',
    checks,
    timestamp: new Date().toISOString(),
  });
});
```

### Error Tracking
```typescript
// Using Sentry
import * as Sentry from '@sentry/node';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
});

// Capture errors
app.use((err, req, res, next) => {
  Sentry.captureException(err);
  res.status(500).json({ error: 'Internal server error' });
});
```

### Analytics
```typescript
// Client-side analytics (privacy-respecting)
import { track } from './lib/analytics';

// Track key events
track('session:start', { regionId: 'threshold' });
track('word:collect', { wordId, partOfSpeech });
track('sentence:complete', { wordCount, duration });
track('canvas:generate', { canvasId, sentence: sentenceHash });
```

---

## Cost Estimation

### Per-User Costs

| Resource | Usage | Cost |
|----------|-------|------|
| Bandwidth | ~5MB per session | ~$0.001 |
| OpenAI (word seeding) | ~2K tokens | ~$0.002 |
| OpenAI (image gen) | 1 DALL-E 3 image | ~$0.04 |
| Server compute | ~10 min session | ~$0.001 |

**Total per session: ~$0.05**

### Monthly Estimates

| Users/Month | Estimated Cost |
|-------------|----------------|
| 100 | ~$5 + hosting |
| 1,000 | ~$50 + hosting |
| 10,000 | ~$500 + hosting |

### Cost Optimization

1. **Cache word seeds**: Same region words for all users for 24h
2. **Limit image generation**: Max 1 per session, or user pays
3. **Use GPT-4o-mini**: Much cheaper than GPT-4
4. **Cloudflare caching**: Reduce bandwidth costs

---

## Security

### API Security
```typescript
// Helmet for security headers
import helmet from 'helmet';
app.use(helmet());

// CORS configuration
app.use(cors({
  origin: process.env.CORS_ORIGIN,
  credentials: true,
}));

// Input validation
import { z } from 'zod';
const validateInput = (schema: z.ZodSchema) => (req, res, next) => {
  try {
    schema.parse(req.body);
    next();
  } catch (error) {
    res.status(400).json({ error: 'Invalid input' });
  }
};
```

### Secrets Management
```bash
# Use environment variables, never commit secrets
# In Railway/Render, use their secrets management
# For local dev, use .env files (gitignored)
```

### Content Moderation
```typescript
// Filter inappropriate content from user-visible outputs
import { OpenAI } from 'openai';

async function moderateContent(text: string): Promise<boolean> {
  const moderation = await openai.moderations.create({
    input: text,
  });

  return !moderation.results[0].flagged;
}
```

---

## Deployment Checklist

### Pre-Launch
- [ ] Environment variables configured
- [ ] API keys rotated to production keys
- [ ] CORS origins set correctly
- [ ] Rate limiting enabled
- [ ] Error tracking configured
- [ ] Health checks working
- [ ] SSL certificates valid

### Build
- [ ] Production build successful
- [ ] Bundle size acceptable (<2MB initial)
- [ ] Assets compressed
- [ ] Source maps uploaded to error tracker

### Post-Launch
- [ ] Monitor error rates
- [ ] Check API response times
- [ ] Verify caching working
- [ ] Test on mobile devices
- [ ] Check WebSocket connections

---

## CI/CD Pipeline

### GitHub Actions
```yaml
# .github/workflows/deploy.yml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy-client:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: cd client && npm ci
      - run: cd client && npm run build
      - uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          vercel-args: '--prod'
          working-directory: ./client

  deploy-server:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: cd server && npm ci
      - run: cd server && npm run build
      # Railway deployment via GitHub integration
      # or use railway-deploy action
```

---

## File Structure

```
deployment/
├── docker/
│   ├── Dockerfile.client
│   ├── Dockerfile.server
│   └── docker-compose.yml
├── cloudflare/
│   └── workers/
│       └── cache-rules.js
├── scripts/
│   ├── deploy-client.sh
│   ├── deploy-server.sh
│   └── health-check.sh
└── config/
    ├── vercel.json
    ├── railway.json
    └── wrangler.toml
```

---

## Integration Points

- **01-ARCHITECTURE.md**: Overall system design
- **05-LLM-SEEDING.md**: API cost management
- **06-IMAGE-GENERATION.md**: Image hosting, caching
- **09-MULTIPLAYER.md**: WebSocket scaling
