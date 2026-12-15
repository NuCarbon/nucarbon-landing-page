import assert from 'node:assert/strict';
import test from 'node:test';
import { projectCardView } from '../src/lib/projects.ts';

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
