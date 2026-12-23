import { describe, expect, it } from 'vitest';
import {
  MAX_RESUME_SIZE_BYTES,
  formatFileSize,
  formatUploadDate,
  validateResumeFile,
} from './resumeValidation';

describe('resumeValidation', () => {
  it('accepts a valid PDF file under 5 MB', () => {
    const error = validateResumeFile({
      name: 'Alex_Rivera_Resume.pdf',
      size: 250 * 1024,
      type: 'application/pdf',
    });

    expect(error).toBeNull();
  });

  it('accepts a PDF file at exact 5 MB boundary', () => {
    const error = validateResumeFile({
      name: 'resume.PDF',
      size: MAX_RESUME_SIZE_BYTES,
      type: 'application/pdf',
    });

    expect(error).toBeNull();
  });

  it('rejects missing or empty file', () => {
    expect(validateResumeFile(null)).toBe('Please select a PDF file to upload.');
    expect(
      validateResumeFile({ name: 'empty.pdf', size: 0, type: 'application/pdf' })
    ).toBe('The selected PDF file is empty.');
  });

  it('rejects non-PDF file extension and MIME types', () => {
    expect(
      validateResumeFile({ name: 'resume.docx', size: 1024, type: 'application/pdf' })
    ).toBe('Only PDF (.pdf) resume files are allowed.');

    expect(
      validateResumeFile({ name: 'resume.pdf', size: 1024, type: 'text/plain' })
    ).toBe('Only PDF (application/pdf) files are allowed.');
  });

  it('rejects files larger than 5 MB', () => {
    const error = validateResumeFile({
      name: 'large.pdf',
      size: MAX_RESUME_SIZE_BYTES + 1,
      type: 'application/pdf',
    });

    expect(error).toBe('Resume file size must not exceed 5 MB.');
  });

  it('formats file sizes and upload dates cleanly for display', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2.00 MB');
    expect(formatUploadDate('2026-12-23T10:15:00')).toContain('2026');
  });
});
