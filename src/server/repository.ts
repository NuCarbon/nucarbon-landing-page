// Firestore reads and writes. Every document is validated before it reaches a response.
import { db } from './firebase.ts';
import { isSlug, isUuid } from './ids.ts';
import {
  certificateToJSON,
  footprintToJSON,
  postToJSON,
  projectToJSON,
  type AuthorDocument,
} from './schema.ts';
import type { Author, Certificate, CommunityPost, Footprint, Project } from '../types/app';
import type { UserCalculation } from './calculator.ts';

const COMMUNITY_FEED_SIZE = 50;

/** Lists skip a malformed document instead of failing the whole response. */
function validOrSkipped<T>(path: string, read: () => T): T[] {
  try {
    return [read()];
  } catch (error) {
    console.error(`Skipping ${path}`, error);
    return [];
  }
}

const byName = (a: Project, b: Project) => a.name.localeCompare(b.name, 'pt-BR');

export async function readProjects(limit = 50): Promise<Project[]> {
  const snapshot = await db()
    .collection('projects')
    .where('published', '==', true)
    .limit(limit)
    .get();
  return snapshot.docs
    .flatMap((doc) => validOrSkipped(doc.ref.path, () => projectToJSON(doc.id, doc.data())))
    .sort(byName);
}

/** Published projects among `ids`, in the given order; unknown or unpublished IDs are dropped. */
export async function readProjectsByIds(ids: readonly string[]): Promise<Project[]> {
  const validIds = [...new Set(ids)].filter(isUuid);
  if (!validIds.length) return [];
  const database = db();
  const snapshots = await database.getAll(
    ...validIds.map((id) => database.collection('projects').doc(id)),
  );
  return snapshots
    .filter((doc) => doc.exists && doc.data()?.published === true)
    .flatMap((doc) => validOrSkipped(doc.ref.path, () => projectToJSON(doc.id, doc.data())));
}

export async function readProjectBySlug(slug: string): Promise<Project | null> {
  if (!isSlug(slug)) return null;
  const snapshot = await db().collection('projects').where('slug', '==', slug).limit(2).get();
  if (snapshot.size > 1) throw new Error(`Duplicate project slug: ${slug}`);
  const doc = snapshot.docs[0];
  return doc?.data().published === true ? projectToJSON(doc.id, doc.data()) : null;
}

export async function readCommunityPosts(): Promise<CommunityPost[]> {
  const database = db();
  const snapshot = await database
    .collection('posts')
    .orderBy('createdAt', 'desc')
    .limit(COMMUNITY_FEED_SIZE)
    .get();
  if (snapshot.empty) return [];

  const authorIds = [...new Set(snapshot.docs.map((doc) => doc.data().authorId))].filter(isUuid);
  const authorDocs = authorIds.length
    ? await database.getAll(...authorIds.map((id) => database.collection('authors').doc(id)))
    : [];
  const authors = new Map<string, Author>();
  for (const doc of authorDocs) {
    if (!doc.exists) continue;
    const data = doc.data() as AuthorDocument;
    authors.set(doc.id, { id: doc.id as Author['id'], displayName: data.displayName });
  }

  return snapshot.docs.flatMap((doc) =>
    validOrSkipped(doc.ref.path, () => {
      const author = authors.get(doc.data().authorId);
      if (!author) throw new Error('Missing author');
      return postToJSON(doc.id, doc.data(), author);
    }),
  );
}

export interface UserRecord {
  uid: string;
  footprint: Footprint | null;
  /** Stored answer codes; decode them with decodeAnswers, which validates them. */
  calculatorAnswers: unknown;
}

/** The parts of `users/{uid}` the API exposes. Malformed fields read as absent. */
export async function readUser(uid: string): Promise<UserRecord> {
  const data = (await db().collection('users').doc(uid).get()).data();
  return {
    uid,
    footprint: footprintToJSON(data?.footprint),
    calculatorAnswers: data?.calculator?.answers,
  };
}

/**
 * A single atomic merge preserves unrelated profile data and updates the latest calculation and
 * the dashboard footprint together. Retrying overwrites the same fields and adds no history.
 */
export async function saveUserCalculation(uid: string, calculation: UserCalculation) {
  await db().collection('users').doc(uid).set(calculation, { merge: true });
}

/** A certificate by its ID; null when it does not exist or is malformed. */
export async function readCertificate(id: string): Promise<Certificate | null> {
  if (!isUuid(id)) return null;
  const doc = await db().collection('certificates').doc(id).get();
  if (!doc.exists) return null;
  return validOrSkipped(doc.ref.path, () => certificateToJSON(doc.id, doc.data()))[0] ?? null;
}

/** Every certificate of an account, newest first. Sorted here to need no composite index. */
export async function readUserCertificates(uid: string, limit = 100): Promise<Certificate[]> {
  const snapshot = await db()
    .collection('certificates')
    .where('ownerUid', '==', uid)
    .limit(limit)
    .get();
  return snapshot.docs
    .flatMap((doc) => validOrSkipped(doc.ref.path, () => certificateToJSON(doc.id, doc.data())))
    .sort((a, b) => b.issuedAt - a.issuedAt);
}
