'use client';

import React, { useState } from 'react';
import { X, ShieldCheck, Key, Fingerprint, Lock, CheckCircle2, Download, AlertCircle } from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';
import {
  generateSelfSignedCertificate,
  applyCryptographicSignature,
  GeneratedCertificate,
} from '@/lib/pdf/sign';
import { downloadUint8Array } from '@/lib/utils';

interface CertModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CertModal({ isOpen, onClose }: CertModalProps) {
  const { pdfBytes, fileName, loadDocument } = usePdfStore();

  const [signerName, setSignerName] = useState('');
  const [organization, setOrganization] = useState('');
  const [country, setCountry] = useState('US');
  const [reason, setReason] = useState('');
  
  const [cert, setCert] = useState<GeneratedCertificate | null>(null);
  const [signedResult, setSignedResult] = useState<any | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGenerateAndSign = async () => {
    if (!pdfBytes) {
      setError('No active document loaded.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const sName = signerName.trim() || 'Authorized Signer';
      const org = organization.trim() || 'Organization';
      const rsn = reason.trim() || 'Formal Document Certification & Verification';

      // 1. Generate local 2048-bit RSA X.509 certificate
      const newCert = generateSelfSignedCertificate(sName, org, country);
      setCert(newCert);

      // 2. Cryptographically sign PDF digest
      const result = await applyCryptographicSignature(
        pdfBytes,
        newCert.privateKeyPem,
        newCert.certificatePem,
        {
          signerName: sName,
          reason: rsn,
        }
      );

      setSignedResult(result);
      // Update loaded document in workspace
      await loadDocument(result.signedBytes, fileName);
    } catch (cause) {
      const err = cause instanceof Error ? cause : new Error(String(cause));
      console.error(err);
      setError(err?.message || 'Failed to cryptographically sign document');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadSigned = () => {
    if (signedResult?.signedBytes) {
      downloadUint8Array(signedResult.signedBytes, `certified_${fileName}`);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-xl bg-card border border-border rounded-lg shadow-xl overflow-hidden text-card-foreground">
        {/* Header */}
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-accent text-primary flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-foreground">
                Cryptographic X.509 Digital Signature
              </h3>
              <p className="text-xs text-muted-foreground">
                Standards-based RSA 2048-bit certificate & SHA-256 digest sealing
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-md text-muted-foreground hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          {!signedResult ? (
            <>
              <div className="p-3 rounded-md bg-secondary/60 border border-border text-xs text-muted-foreground flex items-start gap-2.5">
                <Lock className="w-4 h-4 shrink-0 mt-0.5 text-primary" />
                <p>
                  Generates an industry-standard X.509 digital certificate completely on your machine.
                  Computes a SHA-256 document hash and signs it with an RSA private key. Zero private keys are ever uploaded.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-medium text-muted-foreground block mb-1">
                    Signer Full Name (Common Name)
                  </label>
                  <input
                    type="text"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder="e.g. John Doe, Legal Counsel"
                    className="w-full px-3 py-2 rounded-md border border-border bg-secondary/40 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary placeholder:text-muted-foreground/50"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-xs font-medium text-muted-foreground block mb-1">
                    Organization / Company
                  </label>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="e.g. Acme Corporation"
                    className="w-full px-3 py-2 rounded-md border border-border bg-secondary/40 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary placeholder:text-muted-foreground/50"
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-medium text-muted-foreground block mb-1">
                    Certification Statement / Signing Reason
                  </label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Formal Document Certification & Verification"
                    className="w-full px-3 py-2 rounded-md border border-border bg-secondary/40 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary focus:border-primary placeholder:text-muted-foreground/50"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-md bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-md bg-accent/30 border border-border text-foreground flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />
                <div>
                  <div className="font-semibold text-xs">Document Cryptographically Certified</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    Visual certification banner and SHA-256 cryptographic seal applied.
                  </div>
                </div>
              </div>

              {/* Certificate Details */}
              <div className="border border-border rounded-md p-3 bg-secondary/30 space-y-2 text-xs">
                <div className="flex items-center justify-between font-mono text-[11px] pb-2 border-b border-border">
                  <span className="text-muted-foreground">SHA-256 Digest:</span>
                  <span className="font-bold text-foreground">
                    {signedResult.documentDigest.substring(0, 24)}...
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">Signer:</span>
                  <span className="font-medium text-foreground">{signerName}</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">Certificate Issuer:</span>
                  <span className="font-medium text-foreground">{signedResult.certificateInfo.issuer}</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">Key Fingerprint:</span>
                  <span className="font-mono text-muted-foreground">
                    {signedResult.certificateInfo.sha256Fingerprint.substring(0, 20)}...
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border bg-secondary/40 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            Local RSA 2048 Keypair
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-md border border-border text-xs font-medium hover:bg-secondary transition-colors"
            >
              {signedResult ? 'Close' : 'Cancel'}
            </button>
            {!signedResult ? (
              <button
                onClick={handleGenerateAndSign}
                disabled={isProcessing}
                className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-1.5 disabled:opacity-50 transition-colors"
              >
                <Key className="w-3.5 h-3.5" />
                <span>{isProcessing ? 'Certifying...' : 'Sign & Certify'}</span>
              </button>
            ) : (
              <button
                onClick={handleDownloadSigned}
                className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-hover text-white text-xs font-medium shadow-xs flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Certified PDF</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
