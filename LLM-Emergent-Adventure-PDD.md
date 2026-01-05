Below is a detailed design document for an online playable research art piece (game-adjacent experience) built in React + TypeScript, using OpenAI via a small backend (Option A). It focuses on UI, LLM logic, and the core principles that make the experience coherent—plus the practical problems you’ll hit and how to solve them.

Design Document: “Sentence-Walker” (working title)
1) Concept and Intent
What it is

A navigable experience where language is locomotion.

The player “moves” by choosing words/phrases.

Each move updates the context (the “path”).

The path accumulates into an emergent sentence / poem / description.

The world is not a map of tiles; it’s a map of meaning.

What it is not

Not a score-chasing game.

Not a branching narrative with authored nodes.

Not a sandbox chat.

It’s a guided semantic walk: the system continuously offers a small set of movement options that feel like directions through a conceptual environment.

Core artistic principle

Meaning emerges from traversal.
The “place” is the current context, and the “journey” is the sequence of chosen language vectors.

2) Win/Lose and the “Timer / Move Limit” Ending

You suggested: “max moves, then generate whatever image is in context; reaching sunrise is win; other images are game-over.”

That’s solid, and it solves the biggest experiential problem: closure.

Definitions

Session: a single “walk”

Move: selecting one option from the offered directions

Move budget: e.g. 24–40 moves (tunable)

Goal: “a beautiful sunrise” (or chosen goal from a small set)

End conditions

Win: reach the target region (sunrise) before move budget expires.

Soft end (budget expires): generate the image implied by the final state.

Game-over (optional): entering an “end region” that conflicts with the target (e.g., “nightfall,” “storm,” “void”) and locks the session early.

My recommendation for an art piece: keep “game-over” rare, and treat it as alternate endings rather than failure. You can label them as “departures”.

Why the budget matters

It forces the sentence/path to become “complete.”

It prevents infinite meandering.

It creates tension without needing points.

3) User Experience Overview
Primary experience loop

Player sees a minimal 3D-ish/2D world (abstract), plus a “Path Sentence” panel.

They’re offered 4 directional choices (N/E/S/W) as phrases.

Choosing one phrase:

animates movement

appends to the path

updates the “place whisper” (1 line of text)

updates progress toward goal

Repeat until win/end.

Key UI feelings to preserve

The choices should feel like compass headings, not menu options.

The “world” should feel reactive: colors, fog, particles, sound bed (optional).

The text should feel like a trail: you can backtrack and watch meaning unwind.

4) UI Design Spec (React)
Layout (single screen)

A) World View (center / full height)

Abstract space with a cube/avatar.

Background gradient/fog shifts based on mood + proximity to goal.

Subtle parallax / camera drift.

Minimal HUD: move counter, goal name, a small “compass”.

B) Choice Compass (bottom or right)

4 big directional buttons.

Each button shows:

Direction label (N/E/S/W)

A short phrase (2–5 words)

Optional micro-icon (sun, wave, leaf, etc.) derived from “affect tags”.

C) Path Panel (left or overlay)

Displays the evolving sentence / poem as a “trail”.

Each chosen phrase becomes a clickable “step”.

Clicking a prior step triggers backtrack to that step.

D) Whisper Line (top or above compass)

One line: “The light is thinking about arriving.”

This is the “narrative breath” between moves.

Interaction details

Hover/press reveals a slightly longer preview (one extra clause) without committing.

Backtrack is instant but animated: the cube rewinds, the colors revert.

Accessibility: keyboard arrows select N/E/S/W.

Move budget display

A ring indicator around the compass.

Each move ticks it down (visually satisfying).

At 20% remaining, the UI subtly “tightens” (music/ambience ramps).

5) Data Model (Session State)

Keep session state explicit and deterministic on the client.

type Step = {
  id: string;
  dir: "N" | "E" | "S" | "W";
  phrase: string;            // chosen movement phrase
  whisper: string;           // one-line reflection after move
  tags: string[];            // mood/scene tags
  progress: number;          // 0..1 toward goal
  snapshotSeed?: number;     // for deterministic visuals
};

type SessionState = {
  goal: { id: string; label: string; };
  steps: Step[];
  movesRemaining: number;
  ended: boolean;
  endingType?: "WIN" | "BUDGET_END" | "ALT_END";
  finalPrompt?: string;      // used for image generation
  imageUrl?: string;         // generated result
};


Important: your world visuals should be driven by tags/progress/snapshotSeed so backtracking reproduces the same vibe.

6) LLM Responsibilities (What the model must do)

The model is not “chatting.” It’s producing movement affordances.

Each turn, given the session history, it returns:

4 movement choices (N/E/S/W phrases)

A whisper line

A progress estimate (0..1)

tags for visuals

Optional: an end trigger (win / alt-end)

This should be returned as Structured Outputs (schema-validated JSON) so you never fight parsing. OpenAI explicitly recommends Structured Outputs over JSON mode for schema adherence. 
OpenAI Platform
+1

Why Structured Outputs matter here

You want reliable 4-direction outputs every move.

You want consistent fields to drive visuals and logic.

You want to prevent the model from rambling.

7) Prompting Strategy (The “Navigator Contract”)
System role (conceptual)

You are a “Navigator” that:

Always returns exactly 4 directions.

Always keeps at least one direction that moves closer to the goal.

Never says “I can’t.”

Keeps phrases short and evocative.

Keeps a coherent aesthetic over time.

The big practical problem

If you let the model freely improvise, it will drift.
So you enforce:

A schema

A style guide

A progress mechanic

A “goal gravity” rule

Goal gravity rule

At each step, the model must ensure:

One option increases progress meaningfully.

Two options are lateral exploration.

One option is “regression / darkness” (optional, for drama).

This guarantees navigability without feeling railroaded.

8) Move Budget + Ending Generation
When ending is triggered

WIN: when progress ≥ 0.95 and tags include “sunrise-like”.

BUDGET_END: movesRemaining === 0

ALT_END: if the model marks an end condition (rare)

Final image generation prompt

At the end, you assemble a final prompt from:

goal label

last N whispers (e.g. 3)

top tags across the journey

the final “place description” the model provides in the last turn

Then you generate an image.

OpenAI supports image generation via GPT Image models (and via the Responses API tool flow). 
OpenAI Platform
+2
OpenAI Platform
+2

Design choice:
Make the final prompt feel like a “receipt of the journey,” not a generic request.

9) Backend: Minimal, But Necessary

You should not call OpenAI directly from the browser with your key.

Backend responsibilities

Accept session state (or summarized context)

Call OpenAI Responses API (recommended for new projects) 
OpenAI Platform
+1

Return:

structured movement JSON

final image URL (on ending)

Practical problem: latency

You can make it feel snappy by:

animating movement immediately

showing “fog shifting” while waiting

streaming is optional, but for your use-case you mostly want one clean JSON object; streaming is still useful for perceived responsiveness in some UI patterns. 
OpenAI Platform

10) Controlling Costs and Tokens
The main cost risk

If you send the entire path every move, tokens creep up.

Solution: session summarization strategy

Maintain two things:

Full steps client-side (for backtracking + display)

Compressed “state summary” sent to the model

Example fields for the compressed summary:

goal

last 6 phrases

last 3 whispers

running tags histogram

current progress

“style anchor” (1 sentence) that you keep constant for the session

This keeps your prompt small and stable.

11) Reliability: Rate Limits, Errors, and Retries

You will hit:

429s (rate limits)

timeouts

occasional malformed responses (rare with schema)

OpenAI documents retry strategy (exponential backoff + jitter) for rate limit resilience. 
OpenAI Platform
+1

UX rule

When an API call fails:

Do not break immersion with “error.”

Instead show: “The compass hesitates… try again.”

Keep the last state; let user re-request choices.

12) Backtracking (Critical Feature)

Backtracking is the “edit meaning spatially” mechanic.

Implementation

Clicking a prior step truncates steps to that index.

Recompute:

movesRemaining

progress = step.progress

visuals = step.tags + seed

Practical problem

If the model is stochastic, backtracking then moving again could produce entirely different vibes.

That’s fine—it’s part of the art.
But you should maintain a session “style anchor” so it stays in the same world.

13) Safety / Content Boundaries (Needed, but not heavy-handed)

Because users can type anything, add:

simple content filtering in backend

refuse/redirect if prompts request disallowed content

Also: do not allow users to set goals that are hateful/violent/etc.

(We can keep this lightweight and non-intrusive.)

14) MVP Scope (Build Order)
MVP1: Core walk

Goal preset: “a beautiful sunrise”

Move budget: 30

4 choices per step via LLM

Path panel + backtracking

Abstract visuals driven by tags/progress

MVP2: Ending image

On WIN or budget end:

generate final image

show “gallery card” with:

final sentence

image

tags

“export/share” (optional)

MVP3: Multiple goals (small set)

sunrise / city neon / quiet forest / storm at sea / desert mirage

each has different “gravity profile”

15) The “Practical Problems” Checklist (and Solutions)

Model drift / incoherent choices

Use Structured Outputs schema + style anchor + goal gravity rule. 
OpenAI Platform
+1

Token creep / rising cost

Send compressed summary, not full history.

Latency

Animate immediately; reveal choices with subtle delay; optional streaming. 
OpenAI Platform

Rate limits

Backoff + jitter + retry; provide “compass hesitates” UX. 
OpenAI Platform
+1

Key security

Backend proxy only.

Ending prompt quality

Build it from journey artifacts (whispers/tags) instead of one-line “sunrise”.

Backtracking consistency

Use deterministic visual seeds per step; keep session style anchor.

16) OpenAI Model Choices (Practical Default)

Movement / choices model: a fast, cheaper text model is ideal (you’re calling it per move). GPT-4o mini is positioned as fast/affordable and supports structured outputs. 
OpenAI Platform

Ending image model: GPT Image model (e.g., gpt-image-1) 
OpenAI Platform
+1

Use the Responses API for new projects. 
OpenAI Platform
+1