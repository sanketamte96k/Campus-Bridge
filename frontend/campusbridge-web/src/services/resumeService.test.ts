import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from './apiClient';
import {
  deleteMyResume,
  downloadApplicantResumeBlob,
  downloadMyResumeBlob,
  getMyResume,
  uploadResume,
} from './resumeService';

vi.mock('./apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('resumeService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns null when student has no uploaded resume (204)', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ status: 204, data: null });
    const result = await getMyResume();
    expect(result).toBeNull();
    expect(apiClient.get).toHaveBeenCalledWith('/api/student/resume', expect.any(Object));
  });

  it('returns resume metadata when uploaded (200)', async () => {
    const metadata = {
      id: 'res-1',
      fileName: 'Alex_CV.pdf',
      contentType: 'application/pdf',
      fileSize: 102400,
      uploadedAt: '2026-12-23T10:00:00',
    };
    vi.mocked(apiClient.get).mockResolvedValueOnce({ status: 200, data: metadata });

    const result = await getMyResume();
    expect(result).toEqual(metadata);
  });

  it('uploads valid PDF with progress updates and returns metadata', async () => {
    const metadata = {
      id: 'res-1',
      fileName: 'resume.pdf',
      contentType: 'application/pdf',
      fileSize: 2048,
      uploadedAt: '2026-12-23T10:00:00',
    };

    vi.mocked(apiClient.post).mockImplementationOnce(async (_url, _data, config) => {
      config?.onUploadProgress?.({ loaded: 1024, total: 2048 } as never);
      config?.onUploadProgress?.({ loaded: 2048, total: 2048 } as never);
      return { status: 200, data: metadata };
    });

    const file = new File(['%PDF-1.4\n%%EOF'], 'resume.pdf', { type: 'application/pdf' });
    const progressValues: number[] = [];

    const result = await uploadResume(file, (pct) => progressValues.push(pct));

    expect(result).toEqual(metadata);
    expect(progressValues).toEqual([50, 100]);
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/student/resume',
      expect.any(FormData),
      expect.any(Object)
    );
  });

  it('rejects invalid client-side file before calling backend API', async () => {
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });

    await expect(uploadResume(badFile)).rejects.toThrow('Only PDF (.pdf) resume files are allowed.');
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it('propagates backend errors during upload', async () => {
    vi.mocked(apiClient.post).mockRejectedValueOnce(new Error('Invalid or corrupted PDF file content.'));
    const file = new File(['%PDF-1.4'], 'fake.pdf', { type: 'application/pdf' });

    await expect(uploadResume(file)).rejects.toThrow('Invalid or corrupted PDF file content.');
  });

  it('deletes student resume and downloads student/recruiter resume blobs', async () => {
    const blob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    vi.mocked(apiClient.delete).mockResolvedValueOnce({ status: 204 });
    vi.mocked(apiClient.get).mockResolvedValue({ status: 200, data: blob });

    await deleteMyResume();
    expect(apiClient.delete).toHaveBeenCalledWith('/api/student/resume');

    const studentBlob = await downloadMyResumeBlob(true);
    expect(studentBlob).toBe(blob);
    expect(apiClient.get).toHaveBeenCalledWith('/api/student/resume/download', {
      params: { inline: true },
      responseType: 'blob',
    });

    const recruiterBlob = await downloadApplicantResumeBlob('app-123', false);
    expect(recruiterBlob).toBe(blob);
    expect(apiClient.get).toHaveBeenCalledWith('/api/recruiter/applications/app-123/resume/download', {
      params: { inline: false },
      responseType: 'blob',
    });
  });
});
