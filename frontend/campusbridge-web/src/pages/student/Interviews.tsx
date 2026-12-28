import {
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  MapPin,
  RefreshCw,
  Video,
  XCircle,
} from 'lucide-react';
import { useMemo, useState, type FormEvent, type ReactElement } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import {
  InterviewStatusBadge,
  StatusBadge,
} from '../../components/StatusBadge';
import {
  DEFAULT_INTERVIEW_TIMEZONE,
  INTERVIEW_MODE_LABELS,
  INTERVIEW_ROUND_LABELS,
  RESCHEDULE_REASON_CATEGORY_LABELS,
  RESCHEDULE_STATUS_LABELS,
  canStudentRequestReschedule,
  formatTimeRange,
  partitionStudentInterviews,
  validateStudentRescheduleRequest,
} from '../../features/interviews/interviewValidation';
import {
  useAcceptInterview,
  useDeclineInterview,
  useRequestInterviewReschedule,
  useStudentInterviews,
} from '../../features/interviews/useInterviews';
import type {
  RescheduleReasonCategory,
  StudentInterview,
} from '../../types';

const REASON_CATEGORIES: RescheduleReasonCategory[] = [
  'EMERGENCY',
  'MEDICAL',
  'FAMILY',
  'EXAM_COMMITMENT',
  'TECHNICAL_ISSUE',
  'OTHER',
];

export function StudentInterviews(): ReactElement {
  const [searchParams] = useSearchParams();
  const highlightedInterviewId = searchParams.get('highlight');
  const {
    data: interviews = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useStudentInterviews();
  const acceptMutation = useAcceptInterview();
  const declineMutation = useDeclineInterview();
  const rescheduleMutation = useRequestInterviewReschedule();

  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmAcceptTarget, setConfirmAcceptTarget] =
    useState<StudentInterview | null>(null);
  const [declineTarget, setDeclineTarget] = useState<StudentInterview | null>(
    null
  );
  const [declineReason, setDeclineReason] = useState('');
  const [rescheduleTarget, setRescheduleTarget] =
    useState<StudentInterview | null>(null);
  const [proposedDate, setProposedDate] = useState('');
  const [proposedStartTime, setProposedStartTime] = useState('10:00');
  const [proposedEndTime, setProposedEndTime] = useState('11:00');
  const [reasonCategory, setReasonCategory] =
    useState<RescheduleReasonCategory>('EXAM_COMMITMENT');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [additionalMessage, setAdditionalMessage] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  const partitioned = useMemo(
    () => partitionStudentInterviews(interviews),
    [interviews]
  );

  const handleConfirmAccept = async () => {
    if (!confirmAcceptTarget) {
      return;
    }
    setActionError(null);
    try {
      await acceptMutation.mutateAsync(confirmAcceptTarget.id);
      setConfirmAcceptTarget(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to accept invitation.'
      );
      setConfirmAcceptTarget(null);
    }
  };

  const handleDeclineSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!declineTarget) {
      return;
    }
    if (!declineReason.trim()) {
      setModalError('Please enter a reason for declining.');
      return;
    }
    setModalError(null);
    try {
      await declineMutation.mutateAsync({
        interviewId: declineTarget.id,
        reason: declineReason.trim(),
      });
      setDeclineTarget(null);
      setDeclineReason('');
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'Unable to decline invitation.'
      );
    }
  };

  const handleRescheduleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!rescheduleTarget) {
      return;
    }
    const payload = {
      proposedDate,
      proposedStartTime,
      proposedEndTime,
      reasonCategory,
      reason: rescheduleReason.trim(),
      additionalMessage: additionalMessage.trim() || null,
    };
    const errText = validateStudentRescheduleRequest(
      payload,
      rescheduleTarget.timezone || DEFAULT_INTERVIEW_TIMEZONE
    );
    if (errText) {
      setModalError(errText);
      return;
    }
    setModalError(null);
    try {
      await rescheduleMutation.mutateAsync({
        interviewId: rescheduleTarget.id,
        payload,
      });
      setRescheduleTarget(null);
      setRescheduleReason('');
      setAdditionalMessage('');
    } catch (err) {
      setModalError(
        err instanceof Error
          ? err.message
          : 'Unable to submit reschedule request.'
      );
    }
  };

  const openRescheduleModalFor = (interview: StudentInterview) => {
    setModalError(null);
    setProposedDate(interview.interviewDate);
    setProposedStartTime(interview.startTime.slice(0, 5));
    setProposedEndTime(interview.endTime.slice(0, 5));
    setReasonCategory('EXAM_COMMITMENT');
    setRescheduleReason('');
    setAdditionalMessage('');
    setRescheduleTarget(interview);
  };

  const renderInterviewCard = (interview: StudentInterview) => {
    const canRespond =
      interview.status === 'PENDING_RESPONSE' ||
      interview.status === 'RESCHEDULE_REQUESTED';
    const allowPostponement = canStudentRequestReschedule(interview);
    const pendingAltProposal = interview.rescheduleRequests.find(
      (req) =>
        req.status === 'ALTERNATIVE_PROPOSED' &&
        req.alternativeDate &&
        !req.finalConfirmedAt
    );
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
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-ink">
                {interview.title}
              </h3>
              <span className="rounded-md bg-paper px-2 py-0.5 text-xs font-medium text-ink/80">
                Round {interview.roundNumber} ·{' '}
                {INTERVIEW_ROUND_LABELS[interview.interviewRound]}
              </span>
            </div>
            <p className="mt-1 text-sm font-medium text-ink/80">
              {interview.jobTitle} · {interview.company}
              {interview.jobLocation ? ` · ${interview.jobLocation}` : ''}
            </p>
            <p className="text-xs text-ink/60">
              Recruiter: {interview.recruiterName} ({interview.recruiterEmail})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <InterviewStatusBadge status={interview.status} />
            <StatusBadge status={interview.applicationStatus} />
          </div>
        </div>

        <div className="mt-4 grid gap-3 rounded-lg border border-line bg-paper/40 p-3.5 text-xs text-ink/85 sm:grid-cols-3">
          <div className="flex items-start gap-2">
            <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            <div>
              <p className="font-semibold text-ink">Date & time</p>
              <p className="mt-0.5">
                {interview.interviewDate} ·{' '}
                {formatTimeRange(interview.startTime, interview.endTime)}
              </p>
              <p className="text-ink/60">{interview.timezone}</p>
            </div>
          </div>

          <div className="flex items-start gap-2 sm:col-span-2">
            {interview.interviewMode === 'ONLINE' ? (
              <Video className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            ) : (
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            )}
            <div className="min-w-0">
              <p className="font-semibold text-ink">
                Mode: {INTERVIEW_MODE_LABELS[interview.interviewMode]}
              </p>
              {interview.interviewMode === 'ONLINE' && interview.meetingUrl ? (
                <a
                  href={interview.meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-flex items-center gap-1 break-all font-medium text-brand hover:underline"
                >
                  <span>Join meeting</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              ) : (
                <p className="mt-0.5">{interview.venue || 'Venue pending'}</p>
              )}
            </div>
          </div>
        </div>

        {interview.instructions && (
          <div className="mt-3 rounded-md border border-line bg-white px-3.5 py-2.5 text-xs text-ink/80">
            <span className="font-semibold text-ink">Instructions: </span>
            {interview.instructions}
          </div>
        )}

        {interview.status === 'CANCELLED' && interview.responseReason && (
          <div className="mt-3 rounded-md border border-alert/20 bg-alert/10 px-3.5 py-2.5 text-xs text-alert">
            <span className="font-semibold">Cancellation reason: </span>
            {interview.responseReason}
          </div>
        )}

        {interview.status === 'DECLINED' && interview.responseReason && (
          <div className="mt-3 rounded-md border border-line bg-paper/60 px-3.5 py-2.5 text-xs text-ink/75">
            <span className="font-semibold">Your decline reason: </span>
            {interview.responseReason}
          </div>
        )}

        {interview.rescheduleRequests.length > 0 && (
          <div className="mt-3 space-y-2">
            {interview.rescheduleRequests.map((req) => (
              <div
                key={req.id}
                className={`rounded-md border px-3.5 py-2.5 text-xs ${
                  req.status === 'PENDING'
                    ? 'border-indigo-200 bg-indigo-50/70 text-ink'
                    : req.status === 'APPROVED'
                      ? 'border-emerald-200 bg-emerald-50/50 text-ink'
                      : 'border-line bg-paper/50 text-ink/85'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">
                      Postponement request ·{' '}
                      {RESCHEDULE_REASON_CATEGORY_LABELS[req.reasonCategory] ??
                        req.reasonCategory}
                    </span>
                    <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-ink/80">
                      {RESCHEDULE_STATUS_LABELS[req.status] ?? req.status}
                    </span>
                  </div>
                  <span className="text-[11px] text-ink/60">
                    Submitted{' '}
                    {new Date(req.createdAt).toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                {req.originalDate &&
                  req.originalStartTime &&
                  req.originalEndTime && (
                    <p className="mt-1 text-ink/75">
                      Original slot: {req.originalDate} ·{' '}
                      {formatTimeRange(
                        req.originalStartTime,
                        req.originalEndTime
                      )}
                    </p>
                  )}
                <p className="mt-0.5 text-ink/85">
                  Proposed slot: {req.proposedDate} ·{' '}
                  {formatTimeRange(req.proposedStartTime, req.proposedEndTime)}
                </p>
                {req.alternativeDate &&
                  req.alternativeStartTime &&
                  req.alternativeEndTime && (
                    <p className="mt-0.5 font-semibold text-brand">
                      Recruiter alternative proposal: {req.alternativeDate} ·{' '}
                      {formatTimeRange(
                        req.alternativeStartTime,
                        req.alternativeEndTime
                      )}
                      {!req.finalConfirmedAt
                        ? ' (awaiting your confirmation)'
                        : ''}
                    </p>
                  )}
                <p className="mt-0.5 text-ink/75">Reason: {req.reason}</p>
                {req.additionalMessage && (
                  <p className="mt-0.5 text-ink/75">
                    Message: {req.additionalMessage}
                  </p>
                )}
                {req.reviewedAt && (
                  <p className="mt-1 text-[11px] text-ink/65">
                    Reviewed{' '}
                    {new Date(req.reviewedAt).toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                )}
                {req.finalConfirmedAt && (
                  <p className="mt-0.5 text-[11px] font-medium text-emerald-700">
                    Confirmed on{' '}
                    {new Date(req.finalConfirmedAt).toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                )}
                {req.reviewerNote && (
                  <p className="mt-0.5 font-medium text-ink/85">
                    Recruiter response: {req.reviewerNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {interview.feedback && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs text-ink/85">
            <p className="font-semibold text-ink">
              Feedback summary · Recommendation:{' '}
              <span className="text-brand">
                {interview.feedback.recommendation.replace('_', ' ')}
              </span>
            </p>
            <p className="mt-1 text-ink/75">
              Overall rating: {interview.feedback.overallRating}/5
            </p>
            {interview.feedback.strengths && (
              <p className="mt-1">
                <span className="font-semibold">Strengths: </span>
                {interview.feedback.strengths}
              </p>
            )}
            {interview.feedback.improvementAreas && (
              <p className="mt-1">
                <span className="font-semibold">Areas for growth: </span>
                {interview.feedback.improvementAreas}
              </p>
            )}
          </div>
        )}

        {(canRespond || allowPostponement) && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
            {canRespond && (
              <Button
                type="button"
                onClick={() => {
                  setActionError(null);
                  setConfirmAcceptTarget(interview);
                }}
                className="gap-1.5 text-xs"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {pendingAltProposal
                    ? 'Confirm alternative schedule'
                    : 'Accept invitation'}
                </span>
              </Button>
            )}

            {allowPostponement && (
              <Button
                type="button"
                variant={interview.status === 'CONFIRMED' ? 'primary' : 'secondary'}
                onClick={() => openRescheduleModalFor(interview)}
                className="gap-1.5 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Request Postponement / Reschedule</span>
              </Button>
            )}

            {canRespond && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setModalError(null);
                  setDeclineReason('');
                  setDeclineTarget(interview);
                }}
                className="gap-1.5 border-alert/30 text-xs text-alert hover:bg-alert/5"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>Decline</span>
              </Button>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Interviews
        </h1>
        <p className="mt-1 text-sm text-ink/70">
          Review interview invitations, confirm schedules, and view feedback.
        </p>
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
          Loading interviews...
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
          <p className="text-sm font-semibold text-ink">No interviews yet</p>
          <p className="mt-1 text-xs text-ink/65">
            When a recruiter invites you to an interview, it will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          <section>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-ink/70">
              Pending invitations ({partitioned.pending.length})
            </h2>
            {partitioned.pending.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line bg-white/70 px-4 py-4 text-xs text-ink/60">
                No pending interview invitations.
              </p>
            ) : (
              <div className="space-y-4">
                {partitioned.pending.map(renderInterviewCard)}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-ink/70">
              Upcoming confirmed interviews ({partitioned.upcoming.length})
            </h2>
            {partitioned.upcoming.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line bg-white/70 px-4 py-4 text-xs text-ink/60">
                No confirmed upcoming interviews.
              </p>
            ) : (
              <div className="space-y-4">
                {partitioned.upcoming.map(renderInterviewCard)}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-ink/70">
              Previous, declined & cancelled ({partitioned.previous.length})
            </h2>
            {partitioned.previous.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line bg-white/70 px-4 py-4 text-xs text-ink/60">
                No past or closed interviews yet.
              </p>
            ) : (
              <div className="space-y-4">
                {partitioned.previous.map(renderInterviewCard)}
              </div>
            )}
          </section>
        </div>
      )}

      {confirmAcceptTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="accept-confirm-title"
        >
          <div className="w-full max-w-md rounded-xl border border-line bg-white p-5 shadow-lg">
            <h3 id="accept-confirm-title" className="text-base font-bold text-ink">
              Confirm interview attendance
            </h3>
            <p className="mt-2 text-xs text-ink/75">
              Accept <span className="font-semibold">{confirmAcceptTarget.title}</span>{' '}
              for <span className="font-semibold">{confirmAcceptTarget.jobTitle}</span>{' '}
              on {confirmAcceptTarget.interviewDate} (
              {formatTimeRange(
                confirmAcceptTarget.startTime,
                confirmAcceptTarget.endTime
              )}
              )?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setConfirmAcceptTarget(null)}
                disabled={acceptMutation.isPending}
              >
                Back
              </Button>
              <Button
                type="button"
                onClick={() => void handleConfirmAccept()}
                isLoading={acceptMutation.isPending}
                loadingText="Confirming..."
              >
                Confirm attendance
              </Button>
            </div>
          </div>
        </div>
      )}

      {declineTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="decline-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-line bg-white p-5 shadow-lg">
            <h3 id="decline-modal-title" className="text-base font-bold text-ink">
              Decline interview invitation
            </h3>
            <p className="mt-1 text-xs text-ink/70">
              {declineTarget.title} — {declineTarget.jobTitle}
            </p>
            <form onSubmit={handleDeclineSubmit} className="mt-3 space-y-3">
              <div>
                <label
                  htmlFor="decline-reason"
                  className="block text-xs font-semibold text-ink"
                >
                  Reason for declining
                </label>
                <textarea
                  id="decline-reason"
                  rows={3}
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  required
                  placeholder="Please share a short explanation..."
                  className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>
              {modalError && (
                <p className="text-xs font-medium text-alert">{modalError}</p>
              )}
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setDeclineTarget(null)}
                  disabled={declineMutation.isPending}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  isLoading={declineMutation.isPending}
                  loadingText="Declining..."
                  className="bg-alert hover:bg-alert/90"
                >
                  Confirm decline
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-reschedule-title"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-line bg-white p-5 shadow-lg">
            <h3
              id="student-reschedule-title"
              className="text-base font-bold text-ink"
            >
              Request postponement / reschedule
            </h3>
            <p className="mt-1 text-xs text-ink/70">
              Your original schedule ({rescheduleTarget.interviewDate}{' '}
              {formatTimeRange(
                rescheduleTarget.startTime,
                rescheduleTarget.endTime
              )}{' '}
              · {rescheduleTarget.timezone}) stays unchanged until the recruiter
              reviews your request.
            </p>
            <form onSubmit={handleRescheduleSubmit} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="reason-category"
                  className="block text-xs font-semibold text-ink"
                >
                  Reason category
                </label>
                <select
                  id="reason-category"
                  value={reasonCategory}
                  onChange={(e) =>
                    setReasonCategory(
                      e.target.value as RescheduleReasonCategory
                    )
                  }
                  className="mt-1 w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                >
                  {REASON_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {RESCHEDULE_REASON_CATEGORY_LABELS[category]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="reschedule-reason"
                  className="block text-xs font-semibold text-ink"
                >
                  Reason for postponement
                </label>
                <textarea
                  id="reschedule-reason"
                  rows={3}
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  required
                  placeholder="I have an unexpected emergency and will not be able to attend the scheduled interview. Could you please postpone my interview to another convenient date?"
                  className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>
              <div>
                <label
                  htmlFor="proposed-date"
                  className="block text-xs font-semibold text-ink"
                >
                  Suggested new interview date
                </label>
                <input
                  id="proposed-date"
                  type="date"
                  value={proposedDate}
                  onChange={(e) => setProposedDate(e.target.value)}
                  required
                  className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="proposed-start"
                    className="block text-xs font-semibold text-ink"
                  >
                    Suggested start ({rescheduleTarget.timezone})
                  </label>
                  <input
                    id="proposed-start"
                    type="time"
                    value={proposedStartTime}
                    onChange={(e) => setProposedStartTime(e.target.value)}
                    required
                    className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="proposed-end"
                    className="block text-xs font-semibold text-ink"
                  >
                    Suggested end ({rescheduleTarget.timezone})
                  </label>
                  <input
                    id="proposed-end"
                    type="time"
                    value={proposedEndTime}
                    onChange={(e) => setProposedEndTime(e.target.value)}
                    required
                    className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="additional-message"
                  className="block text-xs font-semibold text-ink"
                >
                  Additional message to recruiter (optional)
                </label>
                <input
                  id="additional-message"
                  type="text"
                  value={additionalMessage}
                  onChange={(e) => setAdditionalMessage(e.target.value)}
                  placeholder="Any alternate days or availability window..."
                  className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>
              {modalError && (
                <p className="text-xs font-medium text-alert">{modalError}</p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setRescheduleTarget(null)}
                  disabled={rescheduleMutation.isPending}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  isLoading={rescheduleMutation.isPending}
                  loadingText="Submitting..."
                >
                  Submit request
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
