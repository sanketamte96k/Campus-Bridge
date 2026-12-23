import { Download, Eye, FileText, RefreshCw, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, ReactElement } from 'react';
import {
  formatFileSize,
  formatUploadDate,
  validateResumeFile,
} from '../features/resume/resumeValidation';
import {
  useDeleteResume,
  useMyResume,
  useUploadResume,
} from '../features/resume/useResume';
import { downloadMyResumeBlob } from '../services/resumeService';
import { Button } from './Button';
import { PdfPreviewModal } from './PdfPreviewModal';

export function ResumeSection(): ReactElement {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { data: resume, isLoading, isError, error } = useMyResume();
  const uploadMutation = useUploadResume();
  const deleteMutation = useDeleteResume();

  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleOpenPicker = (): void => {
    setFeedbackError(null);
    setFeedbackSuccess(null);
    fileInputRef.current?.click();
  };

  const handleFileSelected = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) {
      return;
    }

    setFeedbackError(null);
    setFeedbackSuccess(null);

    const validationError = validateResumeFile(file);
    if (validationError) {
      setFeedbackError(validationError);
      return;
    }

    const hadExisting = Boolean(resume);
    setUploadProgress(0);

    uploadMutation.mutate(
      {
        file,
        onProgress: (percent) => setUploadProgress(percent),
      },
      {
        onSuccess: () => {
          setUploadProgress(null);
          setFeedbackSuccess(
            hadExisting ? 'Resume replaced successfully.' : 'Resume uploaded successfully.'
          );
        },
        onError: (err) => {
          setUploadProgress(null);
          setFeedbackError(
            err instanceof Error ? err.message : 'Could not upload resume. Try again.'
          );
        },
      }
    );
  };

  const handlePreview = async (): Promise<void> => {
    if (!resume) {
      return;
    }
    setFeedbackError(null);
    setIsPreviewLoading(true);
    try {
      const blob = await downloadMyResumeBlob(true);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      const nextUrl = URL.createObjectURL(blob);
      setPreviewUrl(nextUrl);
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : 'Could not preview resume.'
      );
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleClosePreview = (): void => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
  };

  const handleDownload = async (): Promise<void> => {
    if (!resume) {
      return;
    }
    setFeedbackError(null);
    setIsDownloading(true);
    try {
      const blob = await downloadMyResumeBlob(false);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = resume.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : 'Could not download resume.'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDelete = (): void => {
    if (!resume) {
      return;
    }
    setFeedbackError(null);
    setFeedbackSuccess(null);

    deleteMutation.mutate(undefined, {
      onSuccess: () => {
        handleClosePreview();
        setFeedbackSuccess('Resume deleted.');
      },
      onError: (err) => {
        setFeedbackError(
          err instanceof Error ? err.message : 'Could not delete resume.'
        );
      },
    });
  };

  const isBusy = uploadMutation.isPending || deleteMutation.isPending;

  return (
    <section
      aria-labelledby="my-resume-heading"
      className="rounded-xl border border-line bg-white p-6 shadow-xs"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 id="my-resume-heading" className="text-lg font-bold text-ink">
            My Resume
          </h2>
          <p className="mt-0.5 text-xs text-ink/70">
            Upload a PDF resume (maximum 5 MB). Recruiters can review it on your job applications.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileSelected}
          aria-label="Select PDF resume file"
          className="hidden"
        />

        {!isLoading && !resume && (
          <Button
            onClick={handleOpenPicker}
            isLoading={uploadMutation.isPending}
            loadingText="Uploading..."
            disabled={isBusy}
            className="gap-2 shrink-0"
          >
            <Upload className="h-4 w-4" />
            <span>Upload PDF</span>
          </Button>
        )}
      </div>

      {uploadMutation.isPending && uploadProgress !== null && (
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-ink/70">
            <span>Uploading resume...</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-paper">
            <div
              role="progressbar"
              aria-valuenow={uploadProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-full bg-brand transition-all duration-150"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {feedbackError && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-alert/20 bg-alert/10 p-3 text-sm text-alert"
        >
          {feedbackError}
        </div>
      )}

      {feedbackSuccess && (
        <div
          role="status"
          className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800"
        >
          {feedbackSuccess}
        </div>
      )}

      {isLoading && (
        <p className="mt-4 text-sm text-ink/70">Loading resume details...</p>
      )}

      {isError && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-alert/20 bg-alert/10 p-3 text-sm text-alert"
        >
          {error instanceof Error ? error.message : 'Could not load resume details.'}
        </div>
      )}

      {!isLoading && !isError && !resume && !uploadMutation.isPending && (
        <div className="mt-4 rounded-lg border border-dashed border-line bg-paper/40 p-5 text-center sm:p-6">
          <FileText className="mx-auto h-7 w-7 text-ink/40" />
          <p className="mt-2 text-sm font-medium text-ink">No resume uploaded yet</p>
          <p className="mt-1 text-xs text-ink/60">
            Select a PDF up to 5 MB to attach it to your student profile.
          </p>
        </div>
      )}

      {!isLoading && !isError && resume && (
        <div className="mt-4 flex flex-col justify-between gap-4 rounded-lg border border-line bg-paper/40 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3 min-w-0">
            <div className="rounded-lg bg-brand/10 p-2.5 text-brand shrink-0">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{resume.fileName}</p>
              <p className="mt-0.5 text-xs text-ink/70">
                {formatFileSize(resume.fileSize)} &bull; Uploaded on {formatUploadDate(resume.uploadedAt)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              onClick={() => void handlePreview()}
              isLoading={isPreviewLoading}
              loadingText="Loading..."
              disabled={isBusy || isPreviewLoading}
              className="gap-1.5 px-3 py-1.5 text-xs"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Preview</span>
            </Button>

            <Button
              variant="secondary"
              onClick={() => void handleDownload()}
              isLoading={isDownloading}
              loadingText="Downloading..."
              disabled={isBusy || isDownloading}
              className="gap-1.5 px-3 py-1.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </Button>

            <Button
              variant="secondary"
              onClick={handleOpenPicker}
              isLoading={uploadMutation.isPending}
              loadingText="Replacing..."
              disabled={isBusy}
              className="gap-1.5 px-3 py-1.5 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Replace</span>
            </Button>

            <Button
              variant="secondary"
              onClick={handleDelete}
              isLoading={deleteMutation.isPending}
              loadingText="Deleting..."
              disabled={isBusy}
              className="gap-1.5 border-alert/30 px-3 py-1.5 text-xs text-alert hover:bg-alert/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </Button>
          </div>
        </div>
      )}

      <PdfPreviewModal
        isOpen={Boolean(previewUrl && resume)}
        fileName={resume?.fileName ?? 'Resume.pdf'}
        previewUrl={previewUrl}
        onDownload={() => void handleDownload()}
        onClose={handleClosePreview}
      />
    </section>
  );
}
