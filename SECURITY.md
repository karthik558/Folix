# Security Policy & Vulnerability Reporting

OpenPDF Studio treats user security and document privacy with the utmost priority.

## Privacy-First Security Architecture
1. **Client-Side Processing:** All core PDF editing, forms, merges, splits, watermarks, annotations, and OCR operations are executed strictly within the client browser memory.
2. **Zero In-Transit File Leakage:** Document files, text streams, and extracted tables are never transmitted to external cloud services or telemetry trackers.
3. **True Irreversible Redaction:** Marked redaction areas permanently obliterate underlying text streams and font glyphs, replacing them with sanitized visual bitmaps.
4. **Cryptographic Signatures:** Private keys generated for X.509 certificates remain ephemeral in RAM and are never persisted or exported without explicit user command.

## Reporting a Vulnerability
If you discover any security vulnerability, please report it privately via GitHub Security Advisories or by emailing security@openpdfstudio.org. Please include:
- A description of the issue and potential impact
- Steps to reproduce or a Proof of Concept (PoC) document
- Browser version and environment details

We commit to acknowledging reports within 48 hours and deploying patches rapidly.
