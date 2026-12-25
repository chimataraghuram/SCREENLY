export interface ConvertedOutput {
  filename: string;
  blob: Blob;
  mime: string;
}

/**
 * Lazy-loads JSZip and bundles multiple converted outputs into a single ZIP file.
 */
export async function bundleOutputsAsZip(
  outputs: ConvertedOutput[],
  zipFilename: string = 'screenly-converted.zip'
): Promise<ConvertedOutput> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const out of outputs) {
    zip.file(out.filename, out.blob);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  return {
    filename: zipFilename,
    blob,
    mime: 'application/zip',
  };
}
