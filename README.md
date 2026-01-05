# Sentence-Walker

A navigable art experience where language is locomotion. Players move by choosing phrases in 4 compass directions, accumulating an emergent sentence/poem while progressing toward a goal.

## Quick Start

### Prerequisites

- Node.js 18+
- OpenAI API key

### Setup

1. **Configure the server environment:**

   ```bash
   cd server
   cp .env.example .env
   # Edit .env and add your OpenAI API key
   ```

2. **Install dependencies:**

   ```bash
   # In the root directory, install both client and server
   cd client && npm install
   cd ../server && npm install
   ```

3. **Start the server:**

   ```bash
   cd server
   npm run dev
   ```

4. **Start the client (in a new terminal):**

   ```bash
   cd client
   npm run dev
   ```

5. **Open your browser to** http://localhost:5173

## How to Play

1. **Choose a destination** - Select from goals like "a beautiful sunrise" or "a city in neon"

2. **Navigate by choosing phrases** - Each turn presents 4 directional choices (N/E/S/W). Each phrase moves you through the semantic landscape.

3. **Discover your style** - After 5 moves, your aesthetic crystallizes based on your choices

4. **Collect objects** - Some paths reveal objects (marked with ✦) that enrich your final image

5. **Reach your destination** - Or let the journey find its own ending when moves run out

## Architecture

```
sentence-walker/
├── client/          # React + Vite + TypeScript + Tailwind
│   ├── components/  # UI components
│   ├── stores/      # Zustand state management
│   ├── hooks/       # Custom hooks (navigation, world rendering)
│   └── lib/         # Utilities (API client, noise, particles)
│
└── server/          # Express + TypeScript
    ├── routes/      # API endpoints
    ├── services/    # OpenAI integration
    └── schemas/     # Zod validation schemas
```

## API Endpoints

- `POST /api/navigate` - Get navigation choices for current position
- `POST /api/generate-image` - Generate final journey image
- `GET /api/health` - Health check

## Configuration

### Server (.env)

```
OPENAI_API_KEY=sk-...
PORT=3001
```

### Client

API base URL is configured in `client/src/lib/api.ts`

## License

MIT
