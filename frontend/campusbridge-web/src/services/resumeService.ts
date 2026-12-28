import apiClient from './apiClient';
import { validateResumeFile } from '../features/resume/resumeValidation';
import type { ResumeMetadata } from '../types';

export async function getMyResume(): Promise<ResumeMetadata | null> {
  const res = await apiClient.get<ResumeMetadata | null>('/api/student/resume', {
    validateStatus: (status) => status === 200 || status === 204,
  });

  if (res.status === 204 || !res.data || !res.data.id) {
    return null;
  }

  return res.data;
}

export async function uploadResume(
  file: File,
  onProgress?: (percent: number) => void
): Promise<ResumeMetadata> {
  const validationError = validateResumeFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const formData = new FormData();
  formData.append('file', file);

  const res = await apiClient.post<ResumeMetadata>('/api/student/resume', formData, {
    onUploadProgress: (event) => {
      if (onProgress && event.total && event.total > 0) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    },
  });

  return res.data;
}

export async function downloadMyResumeBlob(inline = false): Promise<Blob> {
  const res = await apiClient.get<Blob>('/api/student/resume/download', {
    params: { inline },
    responseType: 'blob',
  });
  return res.data;
}

export async function deleteMyResume(): Promise<void> {
  await apiClient.delete('/api/student/resume');
}

export async function downloadApplicantResumeBlob(
  applicationId: string,
  inline = false
): Promise<Blob> {
  const res = await apiClient.get<Blob>(
    `/api/recruiter/applications/${encodeURIComponent(applicationId)}/resume/download`,
    {
      params: { inline },
      responseType: 'blob',
    }
  );
  return res.data;
}
