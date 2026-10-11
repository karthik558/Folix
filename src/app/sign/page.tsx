'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  PenTool,
  ShieldCheck,
  Download,
  Key,
  CheckCircle2,
  Lock,
  Layers,
  ArrowLeft,
} from 'lucide-react';
import { DropZone } from '@/components/common/DropZone';
import {
  generateSelfSignedCertificate,
  applyCryptographicSignature,
  applyElectronicSignature,
  computeDocumentDigestHex,
} from '@/lib/pdf/sign';
import { getPdfMetadata } from '@/lib/pdf/core';
import { renderPdfPageToCanvas } from '@/lib/pdf/pdfjs-loader';
import { fileToUint8Array, downloadUint8Array } from '@/lib/utils';

export default function SignPage() {
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState('Document.pdf');
  const [activeTab, setActiveTab] = useState<'electronic' | 'crypto'>('crypto');

  // Electronic Signature state
  const [typedName, setTypedName] = useState('');
  const [signerReason, setSignerReason] = useState('');

  // Cryptographic Signature state
  const [commonName, setCommonName] = useState('');
  const [organization, setOrganization] = useState('');
  const [country, setCountry] = useState('US');
  const [cryptoReason, setCryptoReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [signedResult, setSignedResult] = useState<any | null>(null);

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const bytes = await fileToUint8Array(file);
    setPdfBytes(bytes);
    setFileName(file.name);
    setSignedResult(null);
  };

  // Cryptographic signing execution
  const handleCryptographicSign = async () => {
    if (!pdfBytes) return;
    setIsProcessing(true);

    try {
      const signer = commonName.trim() || 'Authorized Signer';
      const org = organization.trim() || 'Organization';
      const reason = cryptoReason.trim() || 'Cryptographic document authorization & integrity sealing';

      // 1. Generate local RSA 2048-bit certificate
      const cert = generateSelfSignedCertificate(signer, org, country);

      // 2. Compute SHA-256 hash and sign
      const result = await applyCryptographicSignature(
        pdfBytes,
        cert.privateKeyPem,
        cert.certificatePem,
        {
          signerName: signer,
          reason,
        }
      );

      setSignedResult(result);
      setPdfBytes(result.signedBytes);
    } catch (err) {
      console.error(err);
      alert('Failed to cryptographically sign document');
    } finally {
      setIsProcessing(false);
    }
  };

  // Electronic signature execution
  const handleElectronicSign = async () => {
    if (!pdfBytes) return;
    setIsProcessing(true);

    try {
      const signer = typedName.trim() || 'Authorized Signer';
      const reason = signerReason.trim() || 'Approved and verified';

      // Create cursive signature image on canvas
      const canvas = document.createElement('canvas');
      canvas.width = 400;
      canvas.height = 120;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.font = 'italic 44px cursive';
        ctx.fillStyle = '#0f172a';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillText(signer, 200, 60);
      }
      const dataUrl = canvas.toDataURL('image/png');

      const updated = await applyElectronicSignature(pdfBytes, {
        id: `sig_${Date.now()}`,
        pageIndex: 0,
        x: 50,
        y: 60,
        width: 180,
        height: 60,
        dataUrl,
        type: 'typed',
        signerName: signer,
        timestamp: new Date().toLocaleDateString(),
        reason,
      });

      downloadUint8Array(updated, `signed_${fileName}`);
    } catch (err) {
      console.error(err);
      alert('Failed to place electronic signature');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 text-foreground">
      {/* Back button */}
      <Link
        href="/tools"
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to all tools</span>
      </Link>

      {/* Header */}
      <div className="pb-4 border-b border-border">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
          Sign & Certify PDF
        </h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Electronic signatures and X.509 cryptographic digital signatures with local in-browser hashing.
        </p>
      </div>

      {!pdfBytes ? (
        <DropZone
          onFilesSelected={handleFileSelect}
          title="Select a PDF to sign or certify"
          subtitle="All hashing and RSA cryptography execute 100% locally in browser memory"
        />
      ) : (
        <div className="bg-card border border-border rounded-lg p-6 shadow-2xs space-y-6">
          <div className="p-4 rounded-md bg-secondary/60 border border-border flex items-center justify-between text-xs">
            <div>
              <div className="font-semibold text-foreground">{fileName}</div>
              <div className="text-muted-foreground">
                Document SHA-256 Digest: {computeDocumentDigestHex(pdfBytes).substring(0, 28)}...
              </div>
            </div>
            <button
              onClick={() => {
                setPdfBytes(null);
                setSignedResult(null);
              }}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Change Document
            </button>
          </div>

          {/* Workflow Toggle */}
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <button
              onClick={() => setActiveTab('crypto')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all ${
                activeTab === 'crypto'
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Cryptographic X.509 Certification (RSA 2048 + SHA-256)</span>
            </button>
            <button
              onClick={() => setActiveTab('electronic')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all ${
                activeTab === 'electronic'
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Electronic Signature (Drawn / Typed)</span>
            </button>
          </div>

          {/* Cryptographic Tab */}
          {activeTab === 'crypto' && (
            <div className="space-y-5">
              <div className="p-3.5 rounded-md bg-secondary/60 border border-border text-xs text-muted-foreground flex items-start gap-2.5">
                <Lock className="w-4 h-4 mt-0.5 text-primary shrink-0" />
                <p className="leading-relaxed">
                  Standards-compliant digital signing: generates a local RSA 2048-bit keypair and self-signed X.509 certificate.
                  Computes the cryptographic SHA-256 hash of your document and binds the digital seal onto the output.
                </p>
              </div>

              {!signedResult ? (
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2 sm:col-span-1">
                    <label className="text-xs font-medium text-muted-foreground block mb-1">
                      Certifying Signer Name
                    </label>
                    <input
                      type="text"
                      value={commonName}
                      onChange={(e) => setCommonName(e.target.value)}
                      placeholder="e.g. John Doe, Director"
                      className="w-full px-3 py-2 rounded-md border border-border bg-secondary/40 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary placeholder:text-muted-foreground/50"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="text-xs font-medium text-muted-foreground block mb-1">
                      Organization
                    </label>
                    <input
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="e.g. Organization or Company"
                      className="w-full px-3 py-2 rounded-md border border-border bg-secondary/40 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary placeholder:text-muted-foreground/50"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs font-medium text-muted-foreground block mb-1">
                      Reason for Certification
                    </label>
                    <input
                      type="text"
                      value={cryptoReason}
                      onChange={(e) => setCryptoReason(e.target.value)}
                      placeholder="e.g. Cryptographic document authorization & integrity sealing"
                      className="w-full px-3 py-2 rounded-md border border-border bg-secondary/40 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary placeholder:text-muted-foreground/50"
                    />
                  </div>

                  <div className="col-span-2 pt-2">
                    <button
                      onClick={handleCryptographicSign}
                      disabled={isProcessing}
                      className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-2 disabled:opacity-50"
                    >
                      <Key className="w-4 h-4" />
                      <span>{isProcessing ? 'Generating RSA Seal...' : 'Sign & Certify PDF'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-md bg-accent/30 border border-border text-foreground flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />
                    <div>
                      <div className="font-semibold text-xs">Document Cryptographically Sealed</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        Visual certificate banner and SHA-256 cryptographic seal applied.
                      </div>
                    </div>
                  </div>

                  <div className="border border-border rounded-md p-3.5 bg-secondary/30 space-y-2 text-xs">
                    <div className="flex items-center justify-between font-mono text-[11px] pb-2 border-b border-border">
                      <span className="text-muted-foreground">Document SHA-256 Digest:</span>
                      <span className="font-bold text-foreground">
                        {signedResult.documentDigest}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-muted-foreground">Signer:</span>
                      <span className="font-semibold text-foreground">{commonName}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-muted-foreground">Cert Fingerprint:</span>
                      <span className="font-mono text-muted-foreground">
                        {signedResult.certificateInfo.sha256Fingerprint}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => downloadUint8Array(signedResult.signedBytes, `certified_${fileName}`)}
                    className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Certified PDF</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Electronic Signature Tab */}
          {activeTab === 'electronic' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-medium text-muted-foreground block mb-1">
                    Signer Full Name
                  </label>
                  <input
                    type="text"
                    value={typedName}
                    onChange={(e) => setTypedName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full px-3 py-2 rounded-md border border-border bg-secondary/40 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary placeholder:text-muted-foreground/50"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-medium text-muted-foreground block mb-1">
                    Reason / Role
                  </label>
                  <input
                    type="text"
                    value={signerReason}
                    onChange={(e) => setSignerReason(e.target.value)}
                    placeholder="e.g. Approved and verified"
                    className="w-full px-3 py-2 rounded-md border border-border bg-secondary/40 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary placeholder:text-muted-foreground/50"
                  />
                </div>
              </div>

              <div className="p-6 border border-border rounded-md bg-white text-center shadow-inner">
                <span className="text-3xl text-slate-900 italic font-serif">
                  {typedName || 'Your Signature'}
                </span>
              </div>

              <button
                onClick={handleElectronicSign}
                disabled={isProcessing}
                className="px-4 py-2 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Place Electronic Signature & Download</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
