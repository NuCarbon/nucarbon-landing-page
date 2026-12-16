import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PROJECTS_CACHE_TAG,
  projectCardView,
  setProjectsCacheHeaders,
  treeGoalView,
  treesSupportedLabel,
} from '../src/lib/projects.ts';

const project = {
  slug: 'mata',
  name: 'Mata',
  biome: 1,
  status: 2,
  municipality: 'Campinas',
  state: 'SP',
  summary: 'Resumo',
  areaHectares: 300,
  restorationProgress: 0.65,
  gallery: [],
  treeGoal: null,
  treesSupported: 0,
};

test('without a goal the card shows restoration progress', () => {
  const view = projectCardView(project);
  assert.equal(view.progressTitle, 'Progresso da restauração');
  assert.equal(view.progressPercent, 65);
});

test('with a goal the card counts mudas paid for, filling at the goal', () => {
  const partial = projectCardView({ ...project, treeGoal: 2000, treesSupported: 150 });
  assert.equal(partial.progressTitle, 'Meta de mudas');
  assert.equal(partial.progressLabel, '150 de 2.000 mudas');
  assert.equal(partial.progressPercent, 7.5);

  const exceeded = projectCardView({ ...project, treeGoal: 2000, treesSupported: 2150 });
  assert.equal(exceeded.progressLabel, '2.150 de 2.000 mudas');
  assert.equal(exceeded.progressPercent, 100);
});

test('the mudas label counts payments, against the goal when there is one', () => {
  assert.equal(
    treesSupportedLabel({ ...project, treesSupported: 10, treeGoal: 2000 }),
    '10 de 2.000 mudas',
  );
  assert.equal(treesSupportedLabel({ ...project, treesSupported: 1 }), '1 muda');
  assert.equal(treesSupportedLabel(project), '0 mudas');
});

test('project pages carry the cache tag a payment purges', () => {
  const headers = new Headers();
  setProjectsCacheHeaders(headers, true);
  assert.equal(headers.get('Netlify-Cache-Tag'), PROJECTS_CACHE_TAG);
});

test('the goal view counts what is left and keeps counting past the goal', () => {
  assert.equal(treeGoalView(project), null);
  const partial = treeGoalView({ ...project, treeGoal: 2000, treesSupported: 10 });
  assert.deepEqual(partial, {
    current: '10',
    goal: '2.000 mudas',
    percent: '0,5%',
    barPercent: 0.5,
    note: 'Faltam 1.990 mudas para a meta.',
  });
  assert.equal(
    treeGoalView({ ...project, treeGoal: 2000, treesSupported: 1999 }).note,
    'Falta 1 muda para a meta.',
  );
  const exceeded = treeGoalView({ ...project, treeGoal: 2000, treesSupported: 2150 });
  assert.equal(exceeded.percent, '107,5%');
  assert.equal(exceeded.barPercent, 100);
  assert.match(exceeded.note, /Meta atingida/);
});
