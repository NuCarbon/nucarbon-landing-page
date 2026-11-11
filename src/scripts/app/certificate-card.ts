import {
  certificateNumber,
  certificatePath,
  certificatePdfPath,
  isCertificateActive,
} from '../../lib/certificates';
import { formatCo2e, formatDate, formatTrees } from '../../lib/format';
import type { Certificate } from '../../types/app';
import { requireElement, setText } from '../dom';

/** Fills a cloned CertificateCard template (components/app/dashboard/CertificateCard.astro). */
export function fillCertificateCard(root: ParentNode, certificate: Certificate): void {
  const active = isCertificateActive(certificate);
  const revoked = certificate.status === 'revoked';
  const status = requireElement(root, '[data-certificate-status]');
  status.textContent = revoked
    ? 'Cancelado'
    : active
      ? `Ativo até ${formatDate(certificate.validUntil)}`
      : `Encerrado em ${formatDate(certificate.validUntil)}`;
  status.dataset.state = revoked ? 'revoked' : active ? 'active' : 'ended';

  setText(root, '[data-certificate-project]', certificate.projectName);
  setText(
    root,
    '[data-certificate-impact]',
    `${formatTrees(certificate.trees)} · ${formatCo2e(certificate.quantityTonnes)}`,
  );
  setText(
    root,
    '[data-certificate-period]',
    `${certificateNumber(certificate.id)} · emitido em ${formatDate(certificate.issuedAt)}`,
  );
  requireElement<HTMLAnchorElement>(root, '[data-certificate-link]').href = certificatePath(
    certificate.id,
  );
  const pdf = requireElement<HTMLAnchorElement>(root, '[data-certificate-pdf]');
  pdf.href = certificatePdfPath(certificate.id);
  pdf.hidden = revoked;
}
