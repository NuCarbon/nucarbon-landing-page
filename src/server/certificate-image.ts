// Support certificates as PDF: a display view, a satori tree (A4 landscape), a PNG, then a
// one-page PDF. Pure and Vite-free like share-image.ts, whose primitives, palette and fonts it
// reuses: endpoints pass loadShareImageAssets() and tests load the same files with fs.
//
// The PDF embeds one high-resolution raster of the layout, so it looks exactly like the satori
// tree, at the cost of text that cannot be selected.
import { PDFDocument } from 'pdf-lib';
import { renderSVG } from 'uqr';
import { certificateNumber, certificatePath } from '../lib/certificates.ts';
import { formatDate, formatPlace, formatTonnes, formatTrees } from '../lib/format.ts';
import type { Certificate } from '../types/app';
import {
  co2e,
  column,
  FONT_FAMILY,
  renderTreeSvg,
  row,
  SHARE_IMAGE_PALETTE as palette,
  svgToPng,
  text,
  type ShareImageAssets,
  type ShareImageElement,
} from './share-image.ts';

/** A4 landscape at 96 dpi; the PNG is rendered at RASTER_WIDTH (~212 dpi) for print. */
export const CERTIFICATE_SIZE = { width: 1123, height: 794 } as const;
const RASTER_WIDTH = 2480;
/** A4 landscape in PDF points. */
const PAGE_SIZE: [number, number] = [841.89, 595.28];

export interface CertificateView {
  number: string;
  holderName: string;
  projectName: string;
  place: string;
  trees: string;
  /** "1,5", drawn before "tCO2e". */
  tonnes: string;
  issuedOn: string;
  validUntil: string;
  /** Unix milliseconds, used as the PDF's creation date. */
  issuedAt: number;
  /** Absolute validation URL encoded in the QR code. */
  validationUrl: string;
  /** The URL without its scheme, as printed under the QR code. */
  validationLabel: string;
  revoked: boolean;
}

/** Display strings for a certificate; `site` is the canonical origin (Astro's `site`). */
export function certificateView(certificate: Certificate, site: string | URL): CertificateView {
  const validationUrl = new URL(certificatePath(certificate.id), site).href;
  return {
    number: certificateNumber(certificate.id),
    holderName: certificate.holderName,
    projectName: certificate.projectName,
    place: formatPlace(certificate),
    trees: formatTrees(certificate.trees),
    tonnes: formatTonnes(certificate.quantityTonnes),
    issuedOn: formatDate(certificate.issuedAt),
    validUntil: formatDate(certificate.validUntil),
    issuedAt: certificate.issuedAt,
    validationUrl,
    validationLabel: validationUrl.replace(/^https?:\/\//, ''),
    revoked: certificate.status === 'revoked',
  };
}

function qrDataUrl(url: string): string {
  const svg = renderSVG(url, {
    ecc: 'M',
    border: 0,
    blackColor: palette.text,
    whiteColor: palette.surface,
  });
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

const image = (src: string, size: number): ShareImageElement => ({
  type: 'img',
  props: { src, width: size, height: size, style: {} },
});

const label = (value: string) =>
  text(
    {
      color: palette.primary,
      fontSize: 15,
      fontWeight: 700,
      letterSpacing: 2.5,
      textTransform: 'uppercase',
    },
    value,
  );

function dates(view: CertificateView): ShareImageElement {
  const entry = (title: string, value: string) =>
    column(
      { gap: 4 },
      text({ color: palette.textMuted, fontSize: 15 }, title),
      text({ color: palette.text, fontSize: 20, fontWeight: 700, whiteSpace: 'nowrap' }, value),
    );
  return row(
    { gap: 40, alignItems: 'flex-end', flexShrink: 0 },
    entry('Emitido em', view.issuedOn),
    entry(
      view.revoked ? 'Situação' : 'Apoio válido até',
      view.revoked ? 'Cancelado' : view.validUntil,
    ),
    entry('Certificado', view.number),
  );
}

function validation(view: CertificateView): ShareImageElement {
  return row(
    { gap: 20, alignItems: 'center' },
    column(
      { gap: 6, alignItems: 'flex-end', width: 260 },
      text({ color: palette.textMuted, fontSize: 15 }, 'Valide este certificado em'),
      text(
        {
          color: palette.primaryDark,
          fontSize: 13,
          fontWeight: 700,
          textAlign: 'right',
          lineHeight: 1.3,
        },
        view.validationLabel,
      ),
    ),
    row(
      {
        padding: 10,
        borderRadius: 12,
        border: `2px solid ${palette.primaryTint}`,
        backgroundColor: palette.surface,
      },
      image(qrDataUrl(view.validationUrl), 120),
    ),
  );
}

/** The satori element tree of a certificate. */
export function certificateTree(view: CertificateView, logoDataUrl: string): ShareImageElement {
  const { width, height } = CERTIFICATE_SIZE;
  return column(
    {
      width,
      height,
      padding: 28,
      backgroundColor: palette.primarySoft,
      fontFamily: FONT_FAMILY,
      color: palette.text,
    },
    column(
      {
        flexGrow: 1,
        justifyContent: 'space-between',
        padding: '40px 56px',
        borderRadius: 20,
        border: `3px solid ${palette.primaryTint}`,
        backgroundColor: palette.surface,
      },
      row(
        { justifyContent: 'space-between', alignItems: 'center' },
        row(
          { alignItems: 'center', gap: 14 },
          image(logoDataUrl, 56),
          text({ color: palette.primaryDark, fontSize: 34, fontWeight: 700 }, 'Nucarbon'),
        ),
        label(view.revoked ? 'Certificado cancelado' : 'Certificado de apoio'),
      ),
      column(
        { gap: 10 },
        text({ color: palette.textMuted, fontSize: 22 }, 'Certificamos que'),
        text(
          { color: palette.text, fontSize: 54, fontWeight: 700, lineHeight: 1.1 },
          view.holderName,
        ),
        text({ color: palette.textMuted, fontSize: 22, marginTop: 8 }, 'apoiou o projeto'),
        text(
          { color: palette.primaryDark, fontSize: 34, fontWeight: 700, lineHeight: 1.15 },
          view.projectName,
        ),
        text({ color: palette.textMuted, fontSize: 18 }, view.place),
      ),
      row(
        { alignItems: 'flex-end', gap: 28 },
        column(
          { gap: 6 },
          text({ color: palette.textMuted, fontSize: 18 }, 'com o equivalente a'),
          text(
            { color: palette.primary, fontSize: 64, fontWeight: 700, lineHeight: 1 },
            view.trees,
          ),
        ),
        co2e(22, `${view.tonnes} t`, 'e compensadas por 12 meses', {
          color: palette.textMuted,
          marginBottom: 8,
        }),
      ),
      row(
        {
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          paddingTop: 24,
          borderTop: `2px solid ${palette.surfaceMuted}`,
        },
        dates(view),
        validation(view),
      ),
    ),
  );
}

export function renderCertificateSvg(
  view: CertificateView,
  assets: ShareImageAssets,
): Promise<string> {
  const { width, height } = CERTIFICATE_SIZE;
  return renderTreeSvg(certificateTree(view, assets.logoDataUrl), width, height, assets);
}

export async function renderCertificatePdf(
  view: CertificateView,
  assets: ShareImageAssets,
): Promise<Uint8Array<ArrayBuffer>> {
  const png = await svgToPng(renderCertificateSvg(view, assets), RASTER_WIDTH, assets.wasm);
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Certificado de apoio ${view.number} | Nucarbon`);
  pdf.setAuthor('Nucarbon');
  pdf.setSubject(`${view.holderName} apoiou o projeto ${view.projectName}`);
  pdf.setCreator('nucarbon.com.br');
  // The issue date keeps every download of a certificate byte-identical.
  pdf.setCreationDate(new Date(view.issuedAt));
  pdf.setModificationDate(new Date(view.issuedAt));

  const page = pdf.addPage(PAGE_SIZE);
  const embedded = await pdf.embedPng(png);
  page.drawImage(embedded, { x: 0, y: 0, width: PAGE_SIZE[0], height: PAGE_SIZE[1] });
  return new Uint8Array(await pdf.save());
}
