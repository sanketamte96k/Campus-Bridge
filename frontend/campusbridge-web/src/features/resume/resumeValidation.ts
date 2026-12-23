export const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024;

export interface FileLike {
  name: string;
  size: number;
  type?: string;
}

export function validateResumeFile(file: FileLike | null | undefined): string | null {
  if (!file || !file.name) {
    return 'Please select a PDF file to upload.';
  }

  if (file.size <= 0) {
    return 'The selected PDF file is empty.';
  }

  if (!file.name.trim().toLowerCase().endsWith('.pdf')) {
    return 'Only PDF (.pdf) resume files are allowed.';
  }

  if (file.type && file.type.trim().toLowerCase() !== 'application/pdf') {
    return 'Only PDF (application/pdf) files are allowed.';
  }

  if (file.size > MAX_RESUME_SIZE_BYTES) {
    return 'Resume file size must not exceed 5 MB.';
  }

  return null;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(1)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function formatUploadDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
