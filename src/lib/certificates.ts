// Support certificates: their 12-month window, the dashboard summary and their URLs.
import type { Certificate, Footprint, UUID } from '../types/app.ts';

/** A contribution pays for one year of compensation, so it counts for 365 days. */
export const CERTIFICATE_VALIDITY_MS = 365 * 24 * 60 * 60 * 1000;

export const certificateValidUntil = (issuedAt: number) => issuedAt + CERTIFICATE_VALIDITY_MS;

export const isCertificateActive = (
  certificate: Pick<Certificate, 'status' | 'validUntil'>,
  now = Date.now(),
) => certificate.status === 'valid' && now < certificate.validUntil;

export interface SupportSummary {
  /** Distinct projects with an active certificate, most recent support first. */
  projectIds: UUID[];
  trees: number;
  tonnes: number;
  /** Active tonnes over the current annual footprint; null without a footprint. */
  footprintShare: number | null;
}

export function supportSummary(
  certificates: readonly Certificate[],
  footprint: Footprint | null,
  now = Date.now(),
): SupportSummary {
  const active = certificates
    .filter((certificate) => isCertificateActive(certificate, now))
    .sort((a, b) => b.issuedAt - a.issuedAt);
  const trees = active.reduce((sum, certificate) => sum + certificate.trees, 0);
  // Sums in hundredths, the precision of every quantity, to avoid float drift.
  const tonnes =
    active.reduce((sum, certificate) => sum + Math.round(certificate.quantityTonnes * 100), 0) /
    100;
  const emissions = footprint?.annualEmissionsTonnes ?? 0;
  return {
    projectIds: [...new Set(active.map((certificate) => certificate.projectId))],
    trees,
    tonnes,
    footprintShare: emissions > 0 ? tonnes / emissions : null,
  };
}

/** Public validation page; printed in every certificate's QR code, so it must never change. */
export const certificatePath = (id: string) => `/certificados/${encodeURIComponent(id)}`;
export const certificatePdfPath = (id: string) => `${certificatePath(id)}.pdf`;

/** Short code shown on the certificate, e.g. "NC-9B2F8F4E". */
export const certificateNumber = (id: string) => `NC-${id.slice(0, 8).toUpperCase()}`;
