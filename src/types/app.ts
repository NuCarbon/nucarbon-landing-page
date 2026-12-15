import type { CalculatorAnswers } from '../lib/calculator/answers.ts';
import type { ContributionPercentage } from '../lib/checkout/amount.ts';

// Persisted codes: never renumber or reuse an existing value.
export enum Biome {
  AtlanticForest = 1,
  Cerrado = 2,
}
export enum ProjectStatus {
  Planting = 1,
  Monitoring = 2,
}
export enum MetricType {
  TreesSupported = 1,
  CarbonOffset = 2,
  ProjectsSupported = 3,
  FootprintCompensated = 4, // Ratio of the current annual footprint (may exceed 1).
}
export enum ReactionType {
  Heart = 1,
  Seedling = 2,
  Applause = 3,
}

export type UUID = `${string}-${string}-${string}-${string}-${string}`;
export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface Project {
  id: UUID;
  slug: string;
  published: boolean;
  biome: Biome;
  location: Coordinates;
  name: string;
  areaHectares: number;
  restorationProgress: number; // Ratio from 0 to 1.
  status: ProjectStatus;
  summary: string;
  description: string;
  municipality: string;
  state: string;
  gallery: { url: string; alt: string }[];
  /** Measured results; null (or a legacy 0) until the project reports them. */
  treesPlanted: number | null;
  carbonTonnes: number | null;
  /** Distinct accounts that paid for mudas; payments add to it. */
  participants: number;
  /** The latest distinct supporters, newest first, at most 3. */
  supporters: ProjectSupporter[];
  species: {
    name: string;
    scientificName: string;
    /** Optional photo; `credit` (author, license) and `sourceUrl` satisfy its license. */
    image?: { url: string; credit: string; sourceUrl: string };
  }[];
  impacts: { title: string; description: string }[];
  timeline: { label: string; description: string }[];
  methodology: string;
  documents: { title: string; url: string }[];
  /** Mudas the project aims to fund; null when it has no goal. Contributions may exceed it. */
  treeGoal: number | null;
  /** Mudas paid for through checkout; payments add to it (0 when never stored). */
  treesSupported: number;
  /** Optional YouTube video shown in "Sobre"; absent on most stored projects. */
  video: { youtubeId: string; title: string } | null;
}

/** Shown publicly among a project's supporters: never a name, email or account ID. */
export interface ProjectSupporter {
  photoUrl: string | null;
  initial: string;
}

export interface ImpactMetric {
  type: MetricType;
  value: number; // Tree or project count, tonnes CO₂e or a ratio, determined by type.
}

export interface Footprint {
  annualEmissionsTonnes: number;
  updatedAt: number; // Unix milliseconds in JSON; Firestore Timestamp in storage.
}

export interface Dashboard {
  footprint: Footprint | null;
  /** Computed from the certificates still within their 12-month window. */
  metrics: ImpactMetric[];
  /** Every certificate of the account, newest first, including ended ones. */
  certificates: Certificate[];
  projects: Project[];
  supportedProjects: Project[];
}

export interface Author {
  id: UUID;
  displayName: string;
}
export interface ReactionCount {
  type: ReactionType;
  count: number;
}

export interface CommunityPost {
  id: UUID;
  author: Author;
  createdAt: number; // Unix milliseconds.
  body: string;
  reactions: ReactionCount[];
  commentCount: number;
}

export interface CommunityResponse {
  posts: CommunityPost[];
}

export interface CalculatorResultResponse {
  result: { answers: CalculatorAnswers; footprint: Footprint } | null;
}

export type ContributionMode = 'manual' | 'percentage';
/**
 * `processing`: the customer finished Stripe Checkout but the payment (e.g. Pix) is not settled.
 * Stored strings: never rename a value.
 */
export type OrderStatus = 'pending' | 'processing' | 'paid' | 'failed' | 'expired';

/** Body of POST /api/checkouts. `trees` (mudas) is ignored for percentage selections. */
export interface CheckoutRequest {
  key: UUID; // Client-generated idempotency key; becomes the order ID.
  slug: string;
  mode: ContributionMode;
  percentage?: ContributionPercentage;
  trees?: number;
  /** Opt-out: keep the buyer's photo out of the project's supporters (still counted). */
  hideSupporter?: boolean;
}

export interface Order {
  id: UUID;
  projectId: UUID;
  projectSlug: string;
  projectName: string;
  quantityTonnes: number;
  trees: number;
  mode: ContributionMode;
  percentage: ContributionPercentage | null;
  pricePerTreeCents: number;
  totalCents: number;
  status: OrderStatus;
  createdAt: number; // Unix milliseconds.
  expiresAt: number;
  paidAt: number | null;
  certificateId: UUID | null;
}

export interface OrderResponse {
  order: Order;
}

/** POST /api/checkouts: the order and the Stripe Embedded Checkout client secret. */
export interface CheckoutSessionResponse {
  order: Order;
  clientSecret: string | null; // Null once the order no longer needs a payment form.
}

/** Stored strings: never rename a value. `revoked` is reserved for refunds. */
export type CertificateStatus = 'valid' | 'revoked';

/** Proof of a paid contribution; it counts towards the dashboard for 12 months. */
export interface Certificate {
  id: UUID;
  holderName: string;
  projectId: UUID;
  projectSlug: string;
  projectName: string;
  municipality: string;
  state: string;
  trees: number;
  quantityTonnes: number;
  status: CertificateStatus;
  issuedAt: number; // Unix milliseconds.
  validUntil: number;
}
