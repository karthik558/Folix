/** Runs on demand in an isolated browser worker. Files stay on the device. */
export async function convertOffice(
  bytes: Uint8Array,
  name: string,
  outputFormat: 'pdf' | 'doc' | 'docx' | 'pptx',
  progress?: (message: string) => void,
) {
  if (!window.crossOriginIsolated) {
    throw new Error('Office conversion needs HTTPS or localhost and cross-origin isolation. Check the hosting headers and reload.');
  }
  if (!bytes.length) throw new Error('Choose a non-empty document.');
  const { createWasmPaths } = await import('@matbee/libreoffice-converter/browser');
  const base = new URL('/engines/office/', location.origin).href;
  // The 2.7 worker's destroy RPC can hang on an unexported PThread.
  // Own a single-use worker so cancellation and teardown always terminate it.
  const worker = new Worker(base + 'worker.js');
  const extension = name.split('.').pop()?.toLowerCase();
  const inputExt = extension === 'md' ? 'txt' : extension;
  let timer: number | undefined;
  try {
    return await new Promise<Uint8Array>((resolve, reject) => {
      timer = window.setTimeout(() => reject(new Error('Office conversion timed out. Try a smaller file.')), 180000);
      worker.onerror = event => reject(new Error(event.message || 'Office worker failed to load.'));
      worker.onmessage = ({ data }) => {
        switch (data.type) {
          case 'loaded':
            worker.postMessage({ id: 1, type: 'init', ...createWasmPaths(base), enableProgressTracking: true });
            break;
          case 'progress':
            if (data.progress?.message) progress?.(data.progress.message);
            break;
          case 'ready': {
            progress?.('Converting document…');
            const inputData = new Uint8Array(bytes);
            worker.postMessage({ id: 2, type: 'convert', inputData, inputExt, outputFormat, filterOptions: '' }, [inputData.buffer]);
            break;
          }
          case 'error':
            reject(new Error(data.error || 'Unable to convert this file.'));
            break;
          case 'result': {
            const output = new Uint8Array(data.data);
            const signature = outputFormat === 'pdf' ? '%PDF-' : outputFormat === 'doc' ? '\xd0\xcf\x11\xe0' : 'PK';
            if (!output.length || !Array.from(signature).every((c, i) => output[i] === c.charCodeAt(0))) {
              reject(new Error('Invalid output. Check the source document format.'));
            } else resolve(output);
            break;
          }
        }
      };
    });
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}
