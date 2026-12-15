// Firestore document shapes and their validation. Validate on both writes and reads:
// a TypeScript cast alone cannot validate what is stored in Firestore.
import { GeoPoint, Timestamp } from 'firebase-admin/firestore';
import { Biome, ProjectStatus, ReactionType } from '../types/app.ts';
import type {
  Author,
  Certificate,
  CertificateStatus,
  CommunityPost,
  Footprint,
  Project,
  ProjectSupporter,
  UUID,
} from '../types/app';
import { isSlug, isUuid } from './ids.ts';

/** `key` (owner UID, or the order ID without one) de-duplicates supporters; it stays server-side. */
export interface SupporterDocument extends ProjectSupporter {
  key: string;
}

interface ProjectDocument extends Omit<
  Project,
  'id' | 'location' | 'video' | 'treeGoal' | 'treesSupported' | 'supporters'
> {
  location: GeoPoint;
  video?: Project['video'];
  treeGoal?: number | null;
  treesSupported?: number;
  recentSupporters?: SupporterDocument[];
  createdAt: Timestamp;
}
interface PostDocument extends Omit<CommunityPost, 'id' | 'author' | 'createdAt'> {
  authorId: UUID;
  createdAt: Timestamp;
}
export type AuthorDocument = Omit<Author, 'id'>;
export interface CertificateDocument extends Omit<Certificate, 'id' | 'issuedAt' | 'validUntil'> {
  orderId: UUID;
  /** Null is reserved for certificates bought before signing in (not offered yet). */
  ownerUid: string | null;
  totalCents: number;
  issuedAt: Timestamp;
  validUntil: Timestamp;
}

const CERTIFICATE_STATUSES: readonly CertificateStatus[] = ['valid', 'revoked'];

type Fields = Record<string, unknown>;

export const isRecord = (value: unknown): value is Fields =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * Accepts only the numeric members of a numeric enum. `Object.values` of a numeric TS enum
 * also lists its member names, so a plain `includes` would accept "CarbonOffset".
 */
export function isEnumValue<E extends object>(
  value: unknown,
  enumObject: E,
): value is Extract<E[keyof E], number> {
  return typeof value === 'number' && Object.values(enumObject).includes(value);
}

const isNonNegative = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isCount = (value: unknown): value is number =>
  isNonNegative(value) && Number.isSafeInteger(value);
const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;
/** The 11-character ID of a YouTube video. */
const isYoutubeId = (value: unknown) => typeof value === 'string' && /^[\w-]{11}$/.test(value);
/** HTTPS URLs or same-origin absolute paths; rejects javascript:, data: and "//host". */
const isSafeUrl = (value: unknown) =>
  typeof value === 'string' && (/^https:\/\/[^\s]+$/.test(value) || /^\/(?!\/)[^\s]*$/.test(value));

function ensure(condition: unknown, path: string, field: string): asserts condition {
  if (!condition) throw new Error(`Invalid document ${path}: ${field}`);
}

function fields(value: unknown, path: string, field: string): Fields {
  ensure(isRecord(value), path, field);
  return value;
}

function validateAuthor(data: Fields, path: string) {
  ensure(isText(data.displayName), path, 'displayName');
}

const PROJECT_LISTS: Record<string, (item: Fields) => boolean> = {
  gallery: (item) => isSafeUrl(item.url) && isText(item.alt),
  species: (item) =>
    isText(item.name) &&
    isText(item.scientificName) &&
    (item.image === undefined ||
      (isRecord(item.image) &&
        isSafeUrl(item.image.url) &&
        isText(item.image.credit) &&
        isSafeUrl(item.image.sourceUrl))),
  impacts: (item) => isText(item.title) && isText(item.description),
  timeline: (item) => isText(item.label) && isText(item.description),
  documents: (item) => isText(item.title) && isSafeUrl(item.url),
};

function validateProject(data: Fields, path: string) {
  ensure(isText(data.name), path, 'name');
  ensure(isSlug(data.slug), path, 'slug');
  ensure(typeof data.published === 'boolean', path, 'published');
  ensure(isEnumValue(data.biome, Biome), path, 'biome');
  ensure(isEnumValue(data.status, ProjectStatus), path, 'status');
  ensure(data.location instanceof GeoPoint, path, 'location must be a GeoPoint');
  ensure(data.createdAt instanceof Timestamp, path, 'createdAt');
  ensure(isNonNegative(data.areaHectares), path, 'areaHectares');
  ensure(
    isNonNegative(data.restorationProgress) && data.restorationProgress <= 1,
    path,
    'restorationProgress must be a 0-1 ratio',
  );
  for (const key of ['summary', 'description', 'municipality', 'state', 'methodology']) {
    ensure(isText(data[key]), path, key);
  }
  for (const key of ['treesPlanted', 'carbonTonnes']) {
    ensure(data[key] === null || isNonNegative(data[key]), path, key);
  }
  ensure(isCount(data.participants), path, 'participants');
  const supporters = data.recentSupporters;
  ensure(
    supporters === undefined ||
      (Array.isArray(supporters) &&
        supporters.every(
          (item) =>
            isRecord(item) &&
            isText(item.key) &&
            isText(item.initial) &&
            (item.photoUrl === null || isSafeUrl(item.photoUrl)),
        )),
    path,
    'recentSupporters',
  );
  ensure(
    data.treeGoal === undefined ||
      data.treeGoal === null ||
      (isCount(data.treeGoal) && data.treeGoal > 0),
    path,
    'treeGoal',
  );
  ensure(data.treesSupported === undefined || isCount(data.treesSupported), path, 'treesSupported');
  const { video } = data;
  ensure(
    video === undefined ||
      video === null ||
      (isRecord(video) && isYoutubeId(video.youtubeId) && isText(video.title)),
    path,
    'video',
  );
  for (const [key, isValidItem] of Object.entries(PROJECT_LISTS)) {
    const list = data[key];
    ensure(Array.isArray(list), path, key);
    for (const item of list) ensure(isValidItem(fields(item, path, key)), path, key);
  }
}

function validatePost(data: Fields, path: string) {
  ensure(isUuid(data.authorId), path, 'authorId');
  ensure(isText(data.body), path, 'body');
  ensure(data.createdAt instanceof Timestamp, path, 'createdAt');
  ensure(isCount(data.commentCount), path, 'commentCount');
  ensure(Array.isArray(data.reactions), path, 'reactions');
  const seen = new Set<number>();
  for (const entry of data.reactions) {
    const reaction = fields(entry, path, 'reactions');
    ensure(
      isEnumValue(reaction.type, ReactionType) && !seen.has(reaction.type),
      path,
      'reaction type must be known and unique',
    );
    ensure(isCount(reaction.count), path, 'reaction count');
    seen.add(reaction.type);
  }
}

function validateCertificate(data: Fields, path: string) {
  ensure(isUuid(data.orderId), path, 'orderId');
  ensure(data.ownerUid === null || isText(data.ownerUid), path, 'ownerUid');
  ensure(isUuid(data.projectId), path, 'projectId');
  ensure(isSlug(data.projectSlug), path, 'projectSlug');
  for (const key of ['holderName', 'projectName', 'municipality', 'state']) {
    ensure(isText(data[key]), path, key);
  }
  ensure(isCount(data.trees), path, 'trees');
  ensure(isNonNegative(data.quantityTonnes), path, 'quantityTonnes');
  ensure(isCount(data.totalCents), path, 'totalCents');
  ensure(CERTIFICATE_STATUSES.includes(data.status as CertificateStatus), path, 'status');
  ensure(data.issuedAt instanceof Timestamp, path, 'issuedAt');
  ensure(
    data.validUntil instanceof Timestamp && data.validUntil.toMillis() > data.issuedAt.toMillis(),
    path,
    'validUntil must follow issuedAt',
  );
}

const validators: Record<string, (data: Fields, path: string) => void> = {
  authors: validateAuthor,
  projects: validateProject,
  posts: validatePost,
  certificates: validateCertificate,
};

/** Throws a descriptive error unless `value` is a valid document for the root-collection `path`. */
export function validateDocument(path: string, value: unknown): void {
  const [collection, id, ...rest] = path.split('/');
  const validate = Object.hasOwn(validators, collection) ? validators[collection] : undefined;
  if (!validate) throw new Error(`Unknown collection: ${collection}`);
  ensure(isUuid(id) && rest.length === 0, path, 'document ID must be a UUID');
  validate(fields(value, path, 'expected an object'), path);
}

export function projectToJSON(id: string, data: unknown): Project {
  validateDocument(`projects/${id}`, data);
  const project = data as ProjectDocument;
  return {
    id: id as UUID,
    name: project.name,
    biome: project.biome,
    status: project.status,
    areaHectares: project.areaHectares,
    restorationProgress: project.restorationProgress,
    location: { latitude: project.location.latitude, longitude: project.location.longitude },
    slug: project.slug,
    published: project.published,
    summary: project.summary,
    description: project.description,
    municipality: project.municipality,
    state: project.state,
    gallery: project.gallery,
    treesPlanted: project.treesPlanted,
    carbonTonnes: project.carbonTonnes,
    participants: project.participants,
    supporters: (project.recentSupporters ?? []).map(({ photoUrl, initial }) => ({
      photoUrl,
      initial,
    })),
    species: project.species,
    impacts: project.impacts,
    timeline: project.timeline,
    methodology: project.methodology,
    documents: project.documents,
    treeGoal: project.treeGoal ?? null,
    treesSupported: project.treesSupported ?? 0,
    video: project.video ?? null,
  };
}

export function postToJSON(id: string, data: unknown, author: Author): CommunityPost {
  validateDocument(`posts/${id}`, data);
  validateDocument(`authors/${author.id}`, author);
  const post = data as PostDocument;
  ensure(post.authorId === author.id, `posts/${id}`, 'authorId must match the author');
  return {
    id: id as UUID,
    author,
    createdAt: post.createdAt.toMillis(),
    body: post.body,
    reactions: post.reactions,
    commentCount: post.commentCount,
  };
}

/** `users/{uid}.footprint`, or null when it is absent or malformed. */
export function footprintToJSON(value: unknown): Footprint | null {
  if (!isRecord(value)) return null;
  const { annualEmissionsTonnes, updatedAt } = value;
  return isNonNegative(annualEmissionsTonnes) && updatedAt instanceof Timestamp
    ? { annualEmissionsTonnes, updatedAt: updatedAt.toMillis() }
    : null;
}

/** The public fields of a certificate: no owner, order or amount paid. */
export function certificateToJSON(id: string, data: unknown): Certificate {
  validateDocument(`certificates/${id}`, data);
  const certificate = data as CertificateDocument;
  return {
    id: id as UUID,
    holderName: certificate.holderName,
    projectId: certificate.projectId,
    projectSlug: certificate.projectSlug,
    projectName: certificate.projectName,
    municipality: certificate.municipality,
    state: certificate.state,
    trees: certificate.trees,
    quantityTonnes: certificate.quantityTonnes,
    status: certificate.status,
    issuedAt: certificate.issuedAt.toMillis(),
    validUntil: certificate.validUntil.toMillis(),
  };
}
