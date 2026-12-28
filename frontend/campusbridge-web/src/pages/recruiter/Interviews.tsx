import {
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  Eye,
  MapPin,
  Plus,
  RefreshCw,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import {
  useEffect,
  useState,
  type FormEvent,
  type ReactElement,
} from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { InterviewFeedbackModal } from '../../components/InterviewFeedbackModal';
import { PdfPreviewModal } from '../../components/PdfPreviewModal';
import { ScheduleInterviewModal } from '../../components/ScheduleInterviewModal';
import {
  InterviewStatusBadge,
  StatusBadge,
} from '../../components/StatusBadge';
import {
  INTERVIEW_MODE_LABELS,
  INTERVIEW_ROUND_LABELS,
  RESCHEDULE_REASON_CATEGORY_LABELS,
  formatTimeRange,
} from '../../features/interviews/interviewValidation';
import {
  useApproveRescheduleRequest,
  useCancelInterview,
  useCompleteInterview,
  useRecruiterInterviews,
  useRejectRescheduleRequest,
  useRescheduleInterview,
  useScheduleInterview,
  useSubmitInterviewFeedback,
} from '../../features/interviews/useInterviews';
import { useRecruiterJobs } from '../../features/recruiter/useRecruiter';
import { downloadApplicantResumeBlob } from '../../services/resumeService';
import type {
  InterviewFeedbackInput,
  InterviewStatus,
  RecruiterInterview,
  RescheduleInterviewInput,
  ScheduleInterviewInput,
} from '../../types';

const STATUS_FILTERS: { label: string; value: InterviewStatus | '' }[] = [
  { label: 'All statuses', value: '' },
  { label: 'Pending response', value: 'PENDING_RESPONSE' },
  { label: 'Confirmed', value: 'CONFIRMED' },
  { label: 'Reschedule requested', value: 'RESCHEDULE_REQUESTED' },
  { label: 'Completed', value: 'COMPLETED' },
  { label: 'Declined', value: 'DECLINED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

export function RecruiterInterviews(): ReactElement {
  const [searchParams] = useSearchParams();
  const highlightedInterviewId = searchParams.get('highlight');
  const [dateFilter, setDateFilter] = useState('');
  const [jobFilter, setJobFilter] = useState('');
  const [studentFilter, setStudentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<InterviewStatus | ''>('');

  const { data: jobs = [] } = useRecruiterJobs();
  const {
    data: interviews = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useRecruiterInterviews({
    date: dateFilter || undefined,
    jobId: jobFilter || undefined,
    student: studentFilter || undefined,
    status: statusFilter || undefined,
  });

  const rescheduleMutation = useRescheduleInterview();
  const scheduleMutation = useScheduleInterview();
  const cancelMutation = useCancelInterview();
  const completeMutation = useCompleteInterview();
  const feedbackMutation = useSubmitInterviewFeedback();
  const approveRescheduleMutation = useApproveRescheduleRequest();
  const rejectRescheduleMutation = useRejectRescheduleRequest();

  const [actionError, setActionError] = useState<string | null>(null);
  const [rescheduleTarget, setRescheduleTarget] =
    useState<RecruiterInterview | null>(null);
  const [nextRoundTarget, setNextRoundTarget] =
    useState<RecruiterInterview | null>(null);
  const [feedbackTarget, setFeedbackTarget] =
    useState<RecruiterInterview | null>(null);
  const [cancelTarget, setCancelTarget] = useState<RecruiterInterview | null>(
    null
  );
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFileName, setPreviewFileName] = useState('');
  const [previewApplicationId, setPreviewApplicationId] = useState<string | null>(
    null
  );
  const [resumeLoadingId, setResumeLoadingId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleViewResume = async (interview: RecruiterInterview) => {
    if (!interview.studentResume) {
      return;
    }
    setActionError(null);
    setResumeLoadingId(interview.id);
    try {
      const blob = await downloadApplicantResumeBlob(
        interview.applicationId,
        true
      );
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      setPreviewUrl(URL.createObjectURL(blob));
      setPreviewFileName(interview.studentResume.fileName);
      setPreviewApplicationId(interview.applicationId);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to preview resume.'
      );
    } finally {
      setResumeLoadingId(null);
    }
  };

  const handleDownloadResume = async (
    applicationId: string,
    fileName: string
  ) => {
    setActionError(null);
    try {
      const blob = await downloadApplicantResumeBlob(applicationId, false);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to download resume.'
      );
    }
  };

  const handleRescheduleSubmit = async (payload: RescheduleInterviewInput) => {
    if (!rescheduleTarget) {
      return;
    }
    await rescheduleMutation.mutateAsync({
      interviewId: rescheduleTarget.id,
      payload,
    });
    setRescheduleTarget(null);
  };

  const handleNextRoundSubmit = async (payload: ScheduleInterviewInput) => {
    if (!nextRoundTarget) {
      return;
    }
    await scheduleMutation.mutateAsync({
      applicationId: nextRoundTarget.applicationId,
      payload,
    });
    setNextRoundTarget(null);
  };

  const handleCancelSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!cancelTarget) {
      return;
    }
    if (!cancelReason.trim()) {
      setCancelError('Please provide a cancellation reason.');
      return;
    }
    setCancelError(null);
    try {
      await cancelMutation.mutateAsync({
        interviewId: cancelTarget.id,
        reason: cancelReason.trim(),
      });
      setCancelTarget(null);
      setCancelReason('');
    } catch (err) {
      setCancelError(
        err instanceof Error ? err.message : 'Unable to cancel interview.'
      );
    }
  };

  const handleComplete = async (interview: RecruiterInterview) => {
    setActionError(null);
    try {
      await completeMutation.mutateAsync(interview.id);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to mark completed.'
      );
    }
  };

  const handleFeedbackSubmit = async (payload: InterviewFeedbackInput) => {
    if (!feedbackTarget) {
      return;
    }
    await feedbackMutation.mutateAsync({
      interviewId: feedbackTarget.id,
      payload,
    });
    setFeedbackTarget(null);
  };

  const handleApproveReschedule = async (
    interviewId: string,
    requestId: string
  ) => {
    setActionError(null);
    try {
      await approveRescheduleMutation.mutateAsync({ interviewId, requestId });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to approve request.'
      );
    }
  };

  const handleRejectReschedule = async (
    interviewId: string,
    requestId: string
  ) => {
    setActionError(null);
    try {
      await rejectRescheduleMutation.mutateAsync({ interviewId, requestId });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to reject request.'
      );
    }
  };

  return (
    <div className="max-w-5xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Interview management
        </h1>
        <p className="mt-1 text-sm text-ink/70">
          Review scheduled interviews, handle reschedule requests, and record
          feedback.
        </p>
      </div>

      <div className="mb-6 grid gap-3 rounded-xl border border-line bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="filter-date"
            className="block text-xs font-semibold text-ink/80"
          >
            Date
          </label>
          <input
            id="filter-date"
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="mt-1 w-full rounded-md border border-line px-3 py-1.5 text-sm text-ink focus:border-brand focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="filter-job"
            className="block text-xs font-semibold text-ink/80"
          >
            Job drive
          </label>
          <select
            id="filter-job"
            value={jobFilter}
            onChange={(e) => setJobFilter(e.target.value)}
            className="mt-1 w-full rounded-md border border-line bg-white px-3 py-1.5 text-sm text-ink focus:border-brand focus:outline-none"
          >
            <option value="">All jobs</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-student"
            className="block text-xs font-semibold text-ink/80"
          >
            Student name or email
          </label>
          <input
            id="filter-student"
            type="search"
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value)}
            placeholder="Search student..."
            className="mt-1 w-full rounded-md border border-line px-3 py-1.5 text-sm text-ink focus:border-brand focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="filter-status"
            className="block text-xs font-semibold text-ink/80"
          >
            Status
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as InterviewStatus | '')
            }
            className="mt-1 w-full rounded-md border border-line bg-white px-3 py-1.5 text-sm text-ink focus:border-brand focus:outline-none"
          >
            {STATUS_FILTERS.map((opt) => (
              <option key={opt.value || 'ALL'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-alert/20 bg-alert/10 px-4 py-3 text-sm text-alert"
        >
          {actionError}
        </div>
      )}

      {isLoading ? (
        <div className="rounded-xl border border-line bg-white p-8 text-center text-sm text-ink/65">
          Loading scheduled interviews...
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-alert/20 bg-alert/10 p-6 text-sm text-alert">
          <p className="font-semibold">Unable to load interviews</p>
          <p className="mt-1">
            {error instanceof Error ? error.message : 'Please try again.'}
          </p>
          <Button
            variant="secondary"
            onClick={() => void refetch()}
            className="mt-3 text-xs"
          >
            Retry
          </Button>
        </div>
      ) : interviews.length === 0 ? (
        <div className="rounded-xl border border-line bg-white p-8 text-center">
          <p className="text-sm font-semibold text-ink">
            No matching interviews
          </p>
          <p className="mt-1 text-xs text-ink/65">
            Schedule interviews from the applicants list of your job postings.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {interviews.map((interview) => {
            const isEditable =
              interview.status === 'PENDING_RESPONSE' ||
              interview.status === 'CONFIRMED' ||
              interview.status === 'RESCHEDULE_REQUESTED';
            const canComplete = interview.status === 'CONFIRMED';
            const canSubmitFeedback =
              interview.status === 'COMPLETED' && interview.feedback === null;
            const canScheduleNextRound =
              interview.status === 'COMPLETED' &&
              interview.feedback?.recommendation === 'FURTHER_ROUND' &&
              interview.applicationStatus === 'INTERVIEW_COMPLETED';

            const isHighlighted = highlightedInterviewId === interview.id;

            return (
              <article
                key={interview.id}
                className={`rounded-xl border bg-white p-5 shadow-xs ${
                  isHighlighted
                    ? 'border-brand ring-2 ring-brand/25'
                    : 'border-line'
                }`}
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-ink">
                        {interview.studentName}
                      </h2>
                      <span className="rounded-md bg-paper px-2 py-0.5 text-xs font-medium text-ink/80">
                        Round {interview.roundNumber} ·{' '}
                        {INTERVIEW_ROUND_LABELS[interview.interviewRound]}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-ink/65 break-words">
                      <span className="break-all">{interview.studentEmail}</span>
                      {interview.studentProfile
                        ? ` · ${interview.studentProfile.branch} · CGPA ${interview.studentProfile.cgpa}`
                        : ''}
                    </p>
                    <p className="mt-1 text-sm font-medium text-ink/85 break-words">
                      {interview.title} — {interview.jobTitle} (
                      {interview.company})
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <InterviewStatusBadge status={interview.status} />
                    <StatusBadge status={interview.applicationStatus} />
                  </div>
                </div>

                <div className="mt-4 grid gap-3 rounded-lg border border-line bg-paper/40 p-3.5 text-xs text-ink/85 sm:grid-cols-3">
                  <div className="flex items-start gap-2">
                    <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                    <div>
                      <p className="font-semibold text-ink">Schedule</p>
                      <p className="mt-0.5">
                        {interview.interviewDate} ·{' '}
                        {formatTimeRange(
                          interview.startTime,
                          interview.endTime
                        )}
                      </p>
                      <p className="text-ink/60">{interview.timezone}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    {interview.interviewMode === 'ONLINE' ? (
                      <Video className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                    ) : (
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">
                        {INTERVIEW_MODE_LABELS[interview.interviewMode]}
                      </p>
                      {interview.interviewMode === 'ONLINE' &&
                      interview.meetingUrl ? (
                        <a
                          href={interview.meetingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-0.5 inline-flex items-center gap-1 font-medium text-brand hover:underline"
                        >
                          <span>Meeting link</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <p className="mt-0.5 break-words">{interview.venue}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="font-semibold text-ink">Resume</p>
                    {interview.studentResume ? (
                      <div className="mt-1 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleViewResume(interview)}
                          disabled={resumeLoadingId === interview.id}
                          className="inline-flex items-center gap-1 rounded border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper"
                        >
                          <Eye className="h-3 w-3" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleDownloadResume(
                              interview.applicationId,
                              interview.studentResume!.fileName
                            )
                          }
                          className="inline-flex items-center gap-1 rounded border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper"
                        >
                          <Download className="h-3 w-3" />
                          <span>Download</span>
                        </button>
                      </div>
                    ) : (
                      <p className="mt-0.5 text-ink/60">No resume uploaded</p>
                    )}
                  </div>
                </div>

                {interview.rescheduleRequests.some(
                  (req) => req.status === 'PENDING'
                ) && (
                  <div className="mt-3 space-y-2">
                    {interview.rescheduleRequests
                      .filter((req) => req.status === 'PENDING')
                      .map((req) => (
                        <div
                          key={req.id}
                          className="flex flex-col justify-between gap-3 rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 text-xs sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-ink">
                              Reschedule request (
                              {RESCHEDULE_REASON_CATEGORY_LABELS[
                                req.reasonCategory
                              ] ?? req.reasonCategory}
                              ): {req.proposedDate} ·{' '}
                              {formatTimeRange(
                                req.proposedStartTime,
                                req.proposedEndTime
                              )}
                            </p>
                            <p className="mt-0.5 break-words text-ink/75">
                              Student reason: {req.reason}
                            </p>
                            {req.additionalMessage && (
                              <p className="mt-0.5 break-words text-ink/70">
                                Message: {req.additionalMessage}
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <Button
                              type="button"
                              onClick={() =>
                                void handleApproveReschedule(
                                  interview.id,
                                  req.id
                                )
                              }
                              disabled={approveRescheduleMutation.isPending}
                              className="gap-1 px-2.5 py-1 text-xs"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Approve</span>
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() =>
                                void handleRejectReschedule(
                                  interview.id,
                                  req.id
                                )
                              }
                              disabled={rejectRescheduleMutation.isPending}
                              className="gap-1 px-2.5 py-1 text-xs"
                            >
                              <X className="h-3.5 w-3.5" />
                              <span>Reject</span>
                            </Button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}

                {interview.feedback && (
                  <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 text-xs text-ink/85">
                    <p className="font-semibold text-ink">
                      Recorded feedback · Recommendation:{' '}
                      <span className="text-brand">
                        {interview.feedback.recommendation.replace('_', ' ')}
                      </span>
                    </p>
                    <p className="mt-1">
                      Tech {interview.feedback.technicalRating}/5 · Comm{' '}
                      {interview.feedback.communicationRating}/5 · Problem{' '}
                      {interview.feedback.problemSolvingRating}/5 · Overall{' '}
                      {interview.feedback.overallRating}/5
                    </p>
                    {interview.feedback.interviewerNotes && (
                      <p className="mt-1 text-ink/75">
                        <span className="font-semibold">
                          Private notes:{' '}
                        </span>
                        {interview.feedback.interviewerNotes}
                      </p>
                    )}
                  </div>
                )}

                {(isEditable ||
                  canComplete ||
                  canSubmitFeedback ||
                  canScheduleNextRound) && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                    {canComplete && (
                      <Button
                        type="button"
                        onClick={() => void handleComplete(interview)}
                        disabled={completeMutation.isPending}
                        className="gap-1.5 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Mark completed</span>
                      </Button>
                    )}

                    {canSubmitFeedback && (
                      <Button
                        type="button"
                        onClick={() => setFeedbackTarget(interview)}
                        className="gap-1.5 text-xs"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        <span>Record feedback</span>
                      </Button>
                    )}

                    {canScheduleNextRound && (
                      <Button
                        type="button"
                        onClick={() => setNextRoundTarget(interview)}
                        className="gap-1.5 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Schedule next round</span>
                      </Button>
                    )}

                    {isEditable && (
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => setRescheduleTarget(interview)}
                          className="gap-1.5 text-xs"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Reschedule</span>
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            setCancelError(null);
                            setCancelReason('');
                            setCancelTarget(interview);
                          }}
                          className="gap-1.5 border-alert/30 text-xs text-alert hover:bg-alert/5"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Cancel interview</span>
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ScheduleInterviewModal
        isOpen={Boolean(rescheduleTarget)}
        mode="reschedule"
        candidateName={rescheduleTarget?.studentName ?? ''}
        jobTitle={rescheduleTarget?.jobTitle ?? ''}
        existingInterview={rescheduleTarget}
        isSubmitting={rescheduleMutation.isPending}
        errorMessage={
          rescheduleMutation.error instanceof Error
            ? rescheduleMutation.error.message
            : null
        }
        onClose={() => setRescheduleTarget(null)}
        onSubmitReschedule={handleRescheduleSubmit}
      />

      <ScheduleInterviewModal
        isOpen={Boolean(nextRoundTarget)}
        mode="schedule"
        candidateName={nextRoundTarget?.studentName ?? ''}
        jobTitle={nextRoundTarget?.jobTitle ?? ''}
        isSubmitting={scheduleMutation.isPending}
        errorMessage={
          scheduleMutation.error instanceof Error
            ? scheduleMutation.error.message
            : null
        }
        onClose={() => setNextRoundTarget(null)}
        onSubmitSchedule={handleNextRoundSubmit}
      />

      <InterviewFeedbackModal
        isOpen={Boolean(feedbackTarget)}
        interview={feedbackTarget}
        isSubmitting={feedbackMutation.isPending}
        errorMessage={
          feedbackMutation.error instanceof Error
            ? feedbackMutation.error.message
            : null
        }
        onClose={() => setFeedbackTarget(null)}
        onSubmit={handleFeedbackSubmit}
      />

      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-interview-title"
        >
          <div className="w-full max-w-md rounded-xl border border-line bg-white p-5 shadow-lg">
            <h3
              id="cancel-interview-title"
              className="text-base font-bold text-ink"
            >
              Cancel interview
            </h3>
            <p className="mt-1 text-xs text-ink/70">
              {cancelTarget.title} with {cancelTarget.studentName}
            </p>
            <form onSubmit={handleCancelSubmit} className="mt-3 space-y-3">
              <div>
                <label
                  htmlFor="cancel-reason"
                  className="block text-xs font-semibold text-ink"
                >
                  Cancellation reason
                </label>
                <textarea
                  id="cancel-reason"
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  required
                  placeholder="Panel unavailability; we will send a revised invite."
                  className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>
              {cancelError && (
                <p className="text-xs font-medium text-alert">{cancelError}</p>
              )}
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setCancelTarget(null)}
                  disabled={cancelMutation.isPending}
                >
                  Back
                </Button>
                <Button
                  type="submit"
                  isLoading={cancelMutation.isPending}
                  loadingText="Cancelling..."
                  className="bg-alert hover:bg-alert/90"
                >
                  Confirm cancel
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PdfPreviewModal
        isOpen={Boolean(previewUrl)}
        fileName={previewFileName}
        previewUrl={previewUrl}
        onDownload={
          previewApplicationId
            ? () =>
                void handleDownloadResume(previewApplicationId, previewFileName)
            : undefined
        }
        onClose={() => {
          if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
          }
          setPreviewUrl(null);
          setPreviewApplicationId(null);
        }}
      />
    </div>
  );
}
