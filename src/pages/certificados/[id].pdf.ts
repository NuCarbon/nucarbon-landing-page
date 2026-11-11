// PDF of a support certificate: /certificados/<id>.pdf. Public like the validation page: the
// random certificate ID is the only key, and the PDF shows nothing that page does not.
export const prerender = false;

import type { APIRoute } from 'astro';
import { certificateNumber } from '../../lib/certificates';
import { certificateView, renderCertificatePdf } from '../../server/certificate-image';
import { readCertificate } from '../../server/repository';
import { loadShareImageAssets } from '../../server/share-image-assets';

const noStore = (status: number) =>
  new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

export const GET: APIRoute = async ({ params, site }) => {
  try {
    const certificate = await readCertificate(params.id ?? '');
    if (!certificate) return noStore(404);

    const view = certificateView(certificate, site ?? 'https://nucarbon.com.br');
    const pdf = await renderCertificatePdf(view, loadShareImageAssets());
    return new Response(pdf, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="certificado-${certificateNumber(certificate.id).toLowerCase()}.pdf"`,
        // Short and private: a refund may revoke the certificate.
        'Cache-Control': 'private, max-age=300',
        'X-Robots-Tag': 'noindex',
      },
    });
  } catch (error) {
    console.error('Certificate PDF rendering failed', error);
    return noStore(500);
  }
};
