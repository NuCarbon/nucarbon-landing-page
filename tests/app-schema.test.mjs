import assert from 'node:assert/strict';
import test from 'node:test';
import { GeoPoint, Timestamp } from 'firebase-admin/firestore';
import {
  certificateToJSON,
  footprintToJSON,
  isEnumValue,
  postToJSON,
  projectToJSON,
  validateDocument,
} from '../src/server/schema.ts';
import { Biome, MetricType, ProjectStatus, ReactionType } from '../src/types/app.ts';
import {
  formatMetric,
  formatPercent,
  formatReactions,
  formatFootprint,
  formatTrees,
} from '../src/lib/format.ts';

const projectId = 'a834e161-c18c-48f6-bc36-091a7c359231';
const authorId = 'f279c946-504b-49bc-9e20-cf29c1c0c728';
const postId = '60e5ca51-7f92-46df-a36c-5c7438bd58e7';
const project = {
  name: 'Projeto de Teste',
  slug: 'projeto-de-teste',
  published: true,
  biome: Biome.AtlanticForest,
  status: ProjectStatus.Monitoring,
  location: new GeoPoint(-22.53, -52.17),
  areaHectares: 120,
  restorationProgress: 0.65,
  createdAt: Timestamp.fromMillis(1791547200000),
  summary: 'Resumo do projeto',
  description: 'Descrição do projeto',
  municipality: 'Município',
  state: 'SP',
  gallery: [{ url: '/projects/forest-hero-2.jpg', alt: 'Floresta' }],
  treesPlanted: 10,
  carbonTonnes: 1.2,
  participants: 2,
  species: [{ name: 'Árvore', scientificName: 'Arbor test' }],
  impacts: [],
  timeline: [],
  methodology: 'Método registrado',
  documents: [],
};
const post = {
  authorId,
  createdAt: Timestamp.fromMillis(1791547200000),
  body: 'Texto de teste',
  reactions: [{ type: ReactionType.Heart, count: 2 }],
  commentCount: 1,
};

test('root collection documents retain native dates and coordinates', () => {
  validateDocument(`projects/${projectId}`, project);
  validateDocument(`authors/${authorId}`, { displayName: 'Autor' });
  validateDocument(`posts/${postId}`, post);
  assert.ok(project.location instanceof GeoPoint);
  assert.ok(post.createdAt instanceof Timestamp);
});

test('public project serialization includes only explicit fields', () => {
  const result = projectToJSON(projectId, { ...project, internalNote: 'private' });
  assert.deepEqual(result.location, { latitude: -22.53, longitude: -52.17 });
  assert.equal(result.areaHectares, 120);
  assert.equal(result.restorationProgress, 0.65);
  assert.equal('internalNote' in result, false);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), result);
  assert.equal(result.video, null, 'stored projects without a video expose null');
  assert.equal(result.treeGoal, null);
  assert.equal(result.treesSupported, 0);
  assert.deepEqual(result.supporters, []);
  const unmeasured = projectToJSON(projectId, {
    ...project,
    treesPlanted: null,
    carbonTonnes: null,
  });
  assert.deepEqual([unmeasured.treesPlanted, unmeasured.carbonTonnes], [null, null]);
  const supported = projectToJSON(projectId, {
    ...project,
    recentSupporters: [
      { key: 'firebase-uid', photoUrl: 'https://lh3.googleusercontent.com/a/x', initial: 'M' },
    ],
  });
  assert.deepEqual(supported.supporters, [
    { photoUrl: 'https://lh3.googleusercontent.com/a/x', initial: 'M' },
  ]);
  assert.doesNotMatch(JSON.stringify(supported), /firebase-uid/, 'supporter keys stay server-side');
  const goal = projectToJSON(projectId, { ...project, treeGoal: 2000, treesSupported: 3 });
  assert.deepEqual([goal.treeGoal, goal.treesSupported], [2000, 3]);
  const video = { youtubeId: 'STKZuLPBWUM', title: 'Vídeo do projeto' };
  assert.deepEqual(projectToJSON(projectId, { ...project, video }).video, video);
  const species = [
    {
      name: 'Bugio',
      scientificName: 'Alouatta guariba',
      image: {
        url: '/projects/species/bugio.jpg',
        credit: 'Autor, CC BY 2.0',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:X.jpg',
      },
    },
  ];
  assert.deepEqual(projectToJSON(projectId, { ...project, species }).species, species);
  const serialized = postToJSON(postId, post, { id: authorId, displayName: 'Autor' });
  assert.equal(serialized.createdAt, post.createdAt.toMillis());
});

test('invalid IDs, fields, and unsafe URLs are rejected', () => {
  assert.throws(() => validateDocument('projects/mata', project));
  for (const patch of [
    { areaHectares: '120 hectares' },
    { areaHectares: NaN },
    { restorationProgress: 65 },
    { restorationProgress: -0.1 },
    { location: 'SP' },
    { biome: 999 },
    { status: 'Monitoramento' },
    { createdAt: 'yesterday' },
    { slug: undefined },
    { gallery: [{ url: 'javascript:alert(1)', alt: 'bad' }] },
    { video: { youtubeId: 'https://youtu.be/x', title: 'Vídeo' } },
    { video: { youtubeId: 'STKZuLPBWUM', title: ' ' } },
    { video: 'STKZuLPBWUM' },
    { treeGoal: 0 },
    { treesPlanted: -1 },
    { participants: 1.5 },
    { recentSupporters: [{ photoUrl: null, initial: 'M' }] },
    { recentSupporters: [{ key: 'uid', photoUrl: 'javascript:x', initial: 'M' }] },
    { treeGoal: 1.5 },
    { treesSupported: -1 },
    {
      species: [
        {
          name: 'Bugio',
          scientificName: 'Alouatta guariba',
          image: { url: 'javascript:x', credit: 'A', sourceUrl: '/a' },
        },
      ],
    },
    {
      species: [
        {
          name: 'Bugio',
          scientificName: 'Alouatta guariba',
          image: { url: '/a.jpg', sourceUrl: '/a' },
        },
      ],
    },
  ])
    assert.throws(() => validateDocument(`projects/${projectId}`, { ...project, ...patch }));
  assert.throws(() => validateDocument(`posts/${postId}`, { ...post, commentCount: 1.5 }));
  assert.throws(
    () =>
      validateDocument(`posts/${postId}`, {
        ...post,
        reactions: [
          { type: ReactionType.Heart, count: 1 },
          { type: ReactionType.Heart, count: 2 },
        ],
      }),
    /reaction type/,
  );
  assert.throws(() => validateDocument(`posts/${postId}`, { ...post, authorId: 'Carlos' }));
  assert.throws(() => validateDocument(`orders/${postId}`, {}), /Unknown collection/);
  assert.throws(() => validateDocument(`projects/${projectId}/extra`, project));
  assert.throws(
    () => validateDocument(`projects/${projectId}`, { ...project, name: ' ' }),
    new RegExp(`projects/${projectId}: name`),
  );
});

test('enum codes accept only numeric members', () => {
  assert.equal(isEnumValue(MetricType.CarbonOffset, MetricType), true);
  assert.equal(isEnumValue('CarbonOffset', MetricType), false);
  assert.equal(isEnumValue('2', MetricType), false);
  assert.equal(isEnumValue(99, MetricType), false);
});

test('user footprint drops malformed values', () => {
  const updatedAt = Timestamp.fromMillis(1791547200000);
  assert.deepEqual(footprintToJSON({ annualEmissionsTonnes: 4.8, updatedAt }), {
    annualEmissionsTonnes: 4.8,
    updatedAt: 1791547200000,
  });
  for (const value of [
    undefined,
    { annualEmissionsTonnes: -1, updatedAt },
    { annualEmissionsTonnes: 4.8, updatedAt: 1791547200000 },
  ])
    assert.equal(footprintToJSON(value), null);
});

test('units and labels remain presentation concerns', () => {
  assert.equal(formatFootprint(4.8), '4,8 tCO₂e / ano');
  assert.equal(formatPercent(0.65), '65%');
  assert.equal(formatMetric({ type: MetricType.CarbonOffset, value: 1.2 }).value, '1,2 tCO₂e');
  assert.equal(formatMetric({ type: MetricType.ProjectsSupported, value: 1 }).value, '1 projeto');
  assert.equal(
    formatMetric({ type: MetricType.FootprintCompensated, value: 1.25 }).value,
    '125% compensado',
  );
  assert.equal(formatMetric({ type: 99, value: 1 }), null);
  assert.equal(formatTrees(1), '1 árvore');
  assert.equal(formatTrees(1200), '1.200 árvores');
  assert.equal(formatReactions([{ type: ReactionType.Heart, count: 2 }]), '❤️ 2');
});

test('certificates expose only public fields and reject malformed documents', () => {
  const certificateId = '9b2f8f4e-6a39-4c55-9a43-3c8d8a1f0e21';
  const issuedAt = Timestamp.fromMillis(1793977200000);
  const certificate = {
    orderId: 'c3b0a7a2-1d7e-4a51-8f43-0a6e9d2b7c11',
    ownerUid: 'firebase-uid',
    holderName: 'Maria Silva',
    projectId,
    projectSlug: 'projeto-de-teste',
    projectName: 'Projeto de Teste',
    municipality: 'Teodoro Sampaio',
    state: 'SP',
    trees: 33,
    quantityTonnes: 4.8,
    totalCents: 36000,
    status: 'valid',
    issuedAt,
    validUntil: Timestamp.fromMillis(issuedAt.toMillis() + 365 * 24 * 60 * 60 * 1000),
  };
  const json = certificateToJSON(certificateId, certificate);
  assert.equal(json.issuedAt, issuedAt.toMillis());
  for (const field of ['ownerUid', 'orderId', 'totalCents']) assert.equal(field in json, false);
  assert.doesNotThrow(() =>
    validateDocument(`certificates/${certificateId}`, { ...certificate, ownerUid: null }),
  );

  for (const invalid of [
    { status: 'active' },
    { trees: 1.5 },
    { ownerUid: '' },
    { projectSlug: 'Projeto' },
    { holderName: ' ' },
    { issuedAt: 1793977200000 },
    { validUntil: issuedAt },
  ])
    assert.throws(
      () => certificateToJSON(certificateId, { ...certificate, ...invalid }),
      /Invalid document certificates\//,
      JSON.stringify(invalid),
    );
});
