import type { Project } from '../types/app.ts';
import {
  biomeLabels,
  formatHectares,
  formatInteger,
  formatPercent,
  formatPlace,
  formatSeedlings,
  statusLabels,
} from './format.ts';

export const projectPath = (slug: string) => `/projetos/${encodeURIComponent(slug)}`;

/** Netlify cache tag of every projects page; a settled payment purges it. */
export const PROJECTS_CACHE_TAG = 'projects';

/** Mudas paid for, against the goal when there is one: "10 de 2.000 mudas" or "10 mudas". */
export const treesSupportedLabel = ({ treesSupported, treeGoal }: Project) =>
  treeGoal
    ? `${formatInteger(treesSupported)} de ${formatInteger(treeGoal)} mudas`
    : formatSeedlings(treesSupported);

/** Display-ready card fields, shared by the server-rendered and client-filled ProjectCard. */
export function projectCardView(project: Project) {
  const image = project.gallery[0];
  const { treeGoal, treesSupported } = project;
  // With a goal, the bar tracks mudas paid for; it fills at the goal while the count may pass it.
  const progress = Math.min(
    Math.max(treeGoal ? treesSupported / treeGoal : project.restorationProgress, 0),
    1,
  );

  return {
    href: projectPath(project.slug),
    name: project.name,
    biome: biomeLabels[project.biome],
    place: formatPlace(project),
    summary: project.summary,
    area: formatHectares(project.areaHectares),
    status: statusLabels[project.status],
    progressTitle: treeGoal ? 'Meta de mudas' : 'Progresso da restauração',
    progressLabel: treeGoal ? treesSupportedLabel(project) : formatPercent(progress),
    progressPercent: progress * 100,
    image: image ? { url: image.url, alt: image.alt } : null,
  };
}

/**
 * Public project pages are rendered from Firestore on request. Netlify's CDN may reuse a
 * render for five minutes (and serve it stale while refreshing); browsers always revalidate.
 * Errors are never cached, so a recovered database or a newly published slug shows at once,
 * and a settled payment purges the tag so its mudas count shows at once too.
 */
export function setProjectsCacheHeaders(headers: Headers, cacheable: boolean): void {
  if (!cacheable) {
    headers.set('Cache-Control', 'no-store');
    return;
  }
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  headers.set('Netlify-CDN-Cache-Control', 'public, s-maxage=300, stale-while-revalidate=86400');
  headers.set('Netlify-Cache-Tag', PROJECTS_CACHE_TAG);
}
