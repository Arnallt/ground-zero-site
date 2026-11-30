import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

export const DEPARTMENTS = {
  A: 'Marketing & Growth',
  B: 'Sales & Business Development',
  C: 'Branding & Positioning',
  D: 'Product & Customer Experience',
  E: 'Finance & Commercial',
  F: 'Operations & Systems',
  G: 'People, Hiring & Culture',
  H: 'Founder Development & Strategy',
} as const;
export type DeptCode = keyof typeof DEPARTMENTS;

const PARTS = ['challenge', 'principles', 'audit', 'working', 'experiment', 'rituals'] as const;

const seasons = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/seasons' }),
  schema: z.object({
    number: z.number().int(),
    title: z.string(),
    objective: z.string(),
    startingPoint: z.string(),
    constraints: z.array(z.string()),
    roadmap: z.array(z.string()).default([]),
    successMeasures: z.array(z.string()),
    status: z.enum(['planned', 'in-progress', 'complete']),
    progress: z.number().min(0).max(1),
    bookendGuest: reference('guests').optional(),
  }),
});

const episodes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/episodes' }),
  schema: z.object({
    season: reference('seasons'),
    number: z.number().int(), // finale uses 11
    type: z.enum(['main', 'followup', 'finale']).default('main'),
    parent: reference('episodes').optional(),
    question: z.string(),
    department: z.enum(Object.keys(DEPARTMENTS) as [DeptCode, ...DeptCode[]]),
    topic: z.string(),
    sample: z.boolean().default(false), // placeholder content shown with a SAMPLE tag; remove before launch
    guestBrief: z.string().optional(),
    learn: z.string().optional(),
    working: z.string().optional(),
    buildsOn: z.string().optional(),
    status: z.enum(['upcoming', 'released']),
    releaseDate: z.coerce.date().optional(),
    guest: reference('guests').optional(),
    youtubeId: z.string().optional(),
    audioUrl: z.string().optional(),
    duration: z.number().optional(), // seconds
    chapters: z.array(z.object({ part: z.enum(PARTS), start: z.number() })).default([]),
    advice: z.array(z.object({ id: z.string(), text: z.string() })).default([]),
    experiment: z
      .object({ hypothesis: z.string(), actions: z.array(z.string()), metric: z.string() })
      .optional(),
    results: z
      .array(
        z.object({
          adviceId: z.string(),
          outcome: z.enum(['held', 'revised', 'failed', 'inconclusive']),
          evidence: z.string(),
          figure: z.object({ label: z.string(), value: z.string() }).optional(),
        }),
      )
      .optional(),
    artefact: z.object({ before: z.string(), after: z.string(), label: z.string() }).optional(),
  }),
});

const guests = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/guests' }),
  schema: z.object({
    name: z.string(),
    role: z.string(),
    company: z.string(),
    photo: z.string().optional(),
    blockColour: z.string().optional(),
    signature: z.string().optional(),
    blueprint: z.string().optional(),
    blueprintTitle: z.string().optional(),
    blueprintNote: z.string().optional(),
    position: z.object({ x: z.number(), y: z.number(), z: z.number() }).optional(),
  }),
});

const revisions = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/revisions' }),
  schema: z.object({
    date: z.coerce.date(),
    description: z.string(),
    by: z.string(),
    episode: reference('episodes').optional(),
  }),
});

export const collections = { seasons, episodes, guests, revisions };
