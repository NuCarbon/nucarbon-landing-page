import type { Config } from '@netlify/functions';
import { supportSummary } from '../../src/lib/certificates';
import { json, route } from '../../src/server/http';
import {
  readProjects,
  readProjectsByIds,
  readUser,
  readUserCertificates,
} from '../../src/server/repository';
import { MetricType, type DashboardResponse, type ImpactMetric } from '../../src/types/app';

/** Published projects suggested next to the ones the user already supports. */
const DISCOVER_COUNT = 2;

export default route(
  {
    GET: async (_request, _context, user) => {
      const [account, certificates] = await Promise.all([
        readUser(user.uid),
        readUserCertificates(user.uid),
      ]);
      // Only certificates within their 12-month window count; ended ones stay listed.
      const summary = supportSummary(certificates, account.footprint);
      // Fetching one extra project per supported ID still leaves DISCOVER_COUNT to suggest.
      const [supportedProjects, published] = await Promise.all([
        readProjectsByIds(summary.projectIds),
        readProjects(summary.projectIds.length + DISCOVER_COUNT),
      ]);
      const supported = new Set<string>(summary.projectIds);
      const projects = published
        .filter((project) => !supported.has(project.id))
        .slice(0, DISCOVER_COUNT);

      const metrics: ImpactMetric[] = summary.projectIds.length
        ? [
            { type: MetricType.ProjectsSupported, value: summary.projectIds.length },
            { type: MetricType.TreesSupported, value: summary.trees },
            summary.footprintShare === null
              ? { type: MetricType.CarbonOffset, value: summary.tonnes }
              : { type: MetricType.FootprintCompensated, value: summary.footprintShare },
          ]
        : [];

      return json({
        footprint: account.footprint,
        metrics,
        certificates,
        projects,
        supportedProjects,
      } satisfies DashboardResponse);
    },
  },
  { auth: true, errorMessage: 'Unable to load dashboard' },
);

export const config: Config = { path: '/api/dashboard' };
