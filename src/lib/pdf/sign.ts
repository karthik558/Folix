import forge from 'node-forge';
import { PDFDocument, PDFName, PDFHexString, PDFString, StandardFonts, rgb } from 'pdf-lib';
import { DigitalCertificateInfo, ElectronicSignature } from '@/types/pdf';
import { sanitizeTextForPdf } from './core';

export interface GeneratedCertificate {
  certificatePem: string;
  privateKeyPem: string;
  info: DigitalCertificateInfo;
}

/**
 * Generates an RSA 2048-bit X.509 Digital Certificate in the browser using node-forge.
 * 100% local, no private keys ever leave the client.
 */
export function generateSelfSignedCertificate(
  commonName: string,
  organization: string = 'Folix User',
  country: string = 'US',
  validityDays: number = 365
): GeneratedCertificate {
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();

  cert.publicKey = keys.publicKey;
  cert.serialNumber = '01' + forge.util.bytesToHex(forge.random.getBytesSync(16));
  
  const now = new Date();
  cert.validity.notBefore = now;
  const notAfter = new Date();
  notAfter.setDate(now.getDate() + validityDays);
  cert.validity.notAfter = notAfter;

  const attrs = [
    { name: 'commonName', value: commonName },
    { name: 'countryName', value: country },
    { shortName: 'ST', value: 'Local' },
    { name: 'localityName', value: 'Local' },
    { name: 'organizationName', value: organization },
    { shortName: 'OU', value: 'Folix Cryptographic Identity' },
  ];

  cert.setSubject(attrs);
  cert.setIssuer(attrs);

  cert.setExtensions([
    {
      name: 'basicConstraints',
      cA: false,
    },
    {
      name: 'keyUsage',
      digitalSignature: true,
      nonRepudiation: true,
      keyEncipherment: true,
    },
    {
      name: 'extKeyUsage',
      serverAuth: false,
      clientAuth: true,
      codeSigning: false,
      emailProtection: true,
    },
  ]);

  // Self-sign with SHA-256
  cert.sign(keys.privateKey, forge.md.sha256.create());

  const certPem = forge.pki.certificateToPem(cert);
  const privateKeyPem = forge.pki.privateKeyToPem(keys.privateKey);

  // Compute SHA-256 fingerprint
  const der = forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes();
  const md = forge.md.sha256.create();
  md.update(der);
  const sha256Fingerprint = md.digest().toHex().match(/.{2}/g)?.join(':') || '';

  return {
    certificatePem: certPem,
    privateKeyPem,
    info: {
      commonName,
      organization,
      country,
      issuer: commonName,
      validFrom: now.toISOString(),
      validTo: notAfter.toISOString(),
      sha256Fingerprint,
      isSelfSigned: true,
    },
  };
}

/**
 * Computes the SHA-256 hash of document bytes.
 */
export function computeDocumentDigestHex(bytes: Uint8Array): string {
  const md = forge.md.sha256.create();
  let binary = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, chunk as unknown as number[]);
  }
  md.update(binary);
  return md.digest().toHex();
}

export interface CryptographicSignatureResult {
  signedBytes: Uint8Array;
  documentDigest: string;
  signatureHex: string;
  certificateInfo: DigitalCertificateInfo;
}

/**
 * Apply a Cryptographic Digital Signature with standards-based visual certificate banner and SHA-256 digest.
 */
export async function applyCryptographicSignature(
  pdfBytes: Uint8Array,
  privateKeyPem: string,
  certificatePem: string,
  options: {
    pageIndex?: number;
    signerName: string;
    reason?: string;
    location?: string;
  }
): Promise<CryptographicSignatureResult> {
  const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);
  const cert = forge.pki.certificateFromPem(certificatePem);

  // Compute document digest prior to visual signature metadata injection
  const documentDigest = computeDocumentDigestHex(pdfBytes);

  // Calculate certificate fingerprint
  const der = forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes();
  const certMd = forge.md.sha256.create();
  certMd.update(der);
  const sha256Fingerprint = certMd.digest().toHex().match(/.{2}/g)?.join(':') || '';

  const certInfo: DigitalCertificateInfo = {
    commonName: options.signerName,
    issuer: cert.issuer.getField('CN')?.value as string || 'Self-Signed',
    validFrom: cert.validity.notBefore.toISOString(),
    validTo: cert.validity.notAfter.toISOString(),
    sha256Fingerprint,
    isSelfSigned: true,
  };

  // Embed cryptographic certification block onto the PDF page
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const targetPageIdx = options.pageIndex ?? 0;
  const page = pdfDoc.getPage(targetPageIdx);
  const { width } = page.getSize();

  const stampWidth = 320;
  const stampHeight = 75;
  const stampX = width - stampWidth - 25;
  const stampY = 25;

  // Draw background box
  page.drawRectangle({
    x: stampX,
    y: stampY,
    width: stampWidth,
    height: stampHeight,
    color: rgb(0.97, 0.98, 1.0),
    borderColor: rgb(0.2, 0.45, 0.85),
    borderWidth: 1.5,
  });

  // Draw seal banner
  page.drawRectangle({
    x: stampX,
    y: stampY + stampHeight - 18,
    width: stampWidth,
    height: 18,
    color: rgb(0.2, 0.45, 0.85),
  });

  page.drawText('DIGITALLY CERTIFIED DOCUMENT', {
    x: stampX + 10,
    y: stampY + stampHeight - 13,
    size: 9,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  const cleanSignerName = sanitizeTextForPdf(options.signerName, fontBold);
  page.drawText(`Signer: ${cleanSignerName}`, {
    x: stampX + 10,
    y: stampY + 40,
    size: 8,
    font: fontBold,
    color: rgb(0.1, 0.1, 0.1),
  });

  page.drawText(`Date: ${new Date().toUTCString()}`, {
    x: stampX + 10,
    y: stampY + 28,
    size: 7.5,
    font: fontRegular,
    color: rgb(0.2, 0.2, 0.2),
  });

  page.drawText(`SHA-256: ${documentDigest.substring(0, 28)}...`, {
    x: stampX + 10,
    y: stampY + 16,
    size: 6.5,
    font: fontRegular,
    color: rgb(0.3, 0.3, 0.3),
  });

  page.drawText(`Reason: ${options.reason || 'Document verification and approval'}`, {
    x: stampX + 10,
    y: stampY + 6,
    size: 6.5,
    font: fontRegular,
    color: rgb(0.3, 0.3, 0.3),
  });

  // Reserve a fixed-width CMS container, then sign the final PDF byte ranges.
  // The signature itself is the only portion excluded from those ranges.
  const form = pdfDoc.getForm();
  const fields = form.acroForm.Fields();
  if (!fields) throw new Error('Missing AcroForm fields.');
  if (form.getFields().some(field => field.acroField.dict.get(PDFName.of('FT')) === PDFName.of('Sig'))) {
    throw new Error('Signing this PDF would invalidate an existing signature.');
  }
  const placeholder = '0'.repeat(32768);
  const context = pdfDoc.context;
  const signature = context.register(context.obj({
    Type: 'Sig', Filter: 'Adobe.PPKLite', SubFilter: 'adbe.pkcs7.detached',
    ByteRange: [0, 9999999999, 9999999999, 9999999999],
    Contents: PDFHexString.of(placeholder), M: PDFString.fromDate(new Date()),
    Name: PDFHexString.fromText(options.signerName),
    Reason: PDFHexString.fromText(options.reason || 'Approval'),
  }));
  const widget = context.register(context.obj({
    Type: 'Annot', Subtype: 'Widget', FT: 'Sig', Rect: [0, 0, 0, 0],
    T: PDFString.of('FolixSignature'), V: signature, P: page.ref, F: 4,
  }));
  fields.push(widget);
  page.node.addAnnot(widget);
  form.acroForm.dict.set(PDFName.of('SigFlags'), context.obj(3));

  const signedBytes = await pdfDoc.save({ useObjectStreams: false, updateFieldAppearances: false });
  const ascii = new TextDecoder('latin1').decode(signedBytes);
  const marker = '[ 0 9999999999 9999999999 9999999999 ]';
  const start = ascii.lastIndexOf('/ByteRange ' + marker);
  const first = ascii.indexOf('<' + placeholder + '>', start);
  const last = first + placeholder.length + 2;
  if (start < 0 || first < 0 || last >= signedBytes.length) throw new Error('Could not locate PDF signature container.');
  const range = [0, first, last, signedBytes.length - last];
  const encoder = new TextEncoder();
  signedBytes.set(encoder.encode(('[' + range.join(' ') + ']').padEnd(marker.length)), start + '/ByteRange '.length);
  const cms = forge.pkcs7.createSignedData();
  cms.content = forge.util.createBuffer(signedBytes.slice(0, first).buffer);
  cms.content.putBuffer(forge.util.createBuffer(signedBytes.slice(last).buffer));
  cms.addCertificate(cert);
  cms.addSigner({
    key: privateKey, certificate: cert, digestAlgorithm: forge.pki.oids.sha256,
    authenticatedAttributes: [
      { type: forge.pki.oids.contentType, value: forge.pki.oids.data },
      { type: forge.pki.oids.messageDigest },
      { type: forge.pki.oids.signingTime },
    ],
  });
  cms.sign({ detached: true });
  const signatureHex = forge.util.bytesToHex(forge.asn1.toDer(cms.toAsn1()).getBytes());
  if (signatureHex.length > placeholder.length) throw new Error('Certificate exceeds the reserved signature size.');
  signedBytes.set(encoder.encode(signatureHex), first + 1);

  return {
    signedBytes,
    documentDigest,
    signatureHex,
    certificateInfo: certInfo,
  };
}

/**
 * Apply an Electronic Signature (drawn or typed) onto a PDF page.
 */
export async function applyElectronicSignature(
  pdfBytes: Uint8Array,
  signature: ElectronicSignature
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const page = pdfDoc.getPage(signature.pageIndex);
  const pageHeight = page.getHeight();

  const pdfY = pageHeight - signature.y - signature.height;

  if (signature.dataUrl) {
    const embeddedImage = await pdfDoc.embedPng(signature.dataUrl);
    page.drawImage(embeddedImage, {
      x: signature.x,
      y: pdfY,
      width: signature.width,
      height: signature.height,
    });
  }

  return await pdfDoc.save();
}
