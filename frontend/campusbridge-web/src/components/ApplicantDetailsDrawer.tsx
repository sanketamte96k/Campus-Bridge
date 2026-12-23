import {
  AlertCircle,
  Bell,
  CalendarClock,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  MapPin,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactElement } from 'react';
import { Button } from './Button';
import { InterviewStatusBadge, StatusBadge } from './StatusBadge';
import {
  INTERVIEW_MODE_LABELS,
  INTERVIEW_ROUND_LABELS,
  RECOMMENDATION_LABELS,
  RESCHEDULE_REASON_CATEGORY_LABELS,
  RESCHEDULE_STATUS_LABELS,
  formatTimeRange,
  validateAlternativeProposal,
} from '../features/interviews/interviewValidation';
import {
  deriveApplicantInterviewSummary,
  evaluateApplicantEligibility,
  formatStudentResponseLabel,
} from '../features/recruiter/applicantDetailsHelpers';
import {
  formatFileSize,
  formatUploadDate,
} from '../features/resume/resumeValidation';
import type {
  AppNotification,
  Applicant,
  ApplicationStatus,
  EligibilityRule,
  ProposeAlternativeInput,
  RecruiterInterview,
} from '../types';

export type ApplicantDetailsTab =
  | 'overview'
  | 'resume'
  | 'interviews'
  | 'history'
  | 'decision';

interface ApplicantDetailsDrawerProps {
  applicant: Applicant;
  jobTitle: string;
  jobRules: EligibilityRule;
  interviews: RecruiterInterview[];
  notifications: AppNotification[];
  initialTab?: ApplicantDetailsTab;
  isLoadingInterviews: boolean;
  resumeBusy: boolean;
  statusBusy: boolean;
  interviewBusy: boolean;
  actionError?: string | null;
  onClose: () => void;
  onMarkNotificationRead: (notificationId: string) => void;
  onViewResume: (applicationId: string, fileName: string) => Promise<void>;
  onDownloadResume: (applicationId: string, fileName: string) => Promise<void>;
  onUpdateStatus: (applicationId: string, status: ApplicationStatus) => void;
  onOpenScheduleModal: (applicationId: string, studentName: string) => void;
  onOpenRescheduleModal: (interview: RecruiterInterview) => void;
  onCancelInterview: (interviewId: string, reason: string) => Promise<void>;
  onCompleteInterview: (interviewId: string) => Promise<void>;
  onOpenFeedbackModal: (interview: RecruiterInterview) => void;
  onApproveReschedule: (
    interviewId: string,
    requestId: string,
    reviewerNote?: string
  ) => Promise<void>;
  onRejectReschedule: (
    interviewId: string,
    requestId: string,
    reviewerNote?: string
  ) => Promise<void>;
  onProposeAlternative?: (
    interviewId: string,
    requestId: string,
    payload: ProposeAlternativeInput
  ) => Promise<void>;
}

const TABS: { id: ApplicantDetailsTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'resume', label: 'Resume' },
  { id: 'interviews', label: 'Interview' },
  { id: 'history', label: 'History' },
  { id: 'decision', label: 'Decision' },
];

export function ApplicantDetailsDrawer({
  applicant,
  jobTitle,
  jobRules,
  interviews,
  notifications,
  initialTab = 'overview',
  isLoadingInterviews,
  resumeBusy,
  statusBusy,
  interviewBusy,
  actionError,
  onClose,
  onMarkNotificationRead,
  onViewResume,
  onDownloadResume,
  onUpdateStatus,
  onOpenScheduleModal,
  onOpenRescheduleModal,
  onCancelInterview,
  onCompleteInterview,
  onOpenFeedbackModal,
  onApproveReschedule,
  onRejectReschedule,
  onProposeAlternative,
}: ApplicantDetailsDrawerProps): ReactElement {
  const [activeTab, setActiveTab] = useState<ApplicantDetailsTab>(initialTab);
  const [focusedInterviewId, setFocusedInterviewId] = useState<string | null>(
    null
  );
  const [cancellingInterviewId, setCancellingInterviewId] = useState<
    string | null
  >(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelValidationError, setCancelValidationError] = useState<
    string | null
  >(null);
  const [reviewerNotes, setReviewerNotes] = useState<Record<string, string>>(
    {}
  );
  const [proposingRequestId, setProposingRequestId] = useState<string | null>(
    null
  );
  const [altDate, setAltDate] = useState('');
  const [altStartTime, setAltStartTime] = useState('10:00');
  const [altEndTime, setAltEndTime] = useState('11:00');
  const [altValidationError, setAltValidationError] = useState<string | null>(
    null
  );
  const [confirmDecisionStatus, setConfirmDecisionStatus] = useState<
    'SELECTED' | 'REJECTED' | null
  >(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const { application, name, email, profile, resume } = applicant;
  const summary = deriveApplicantInterviewSummary(application.status, interviews);
  const eligibility = evaluateApplicantEligibility(applicant, jobRules);
  const unreadNotifications = notifications.filter((item) => !item.read);

  const displayedInterview =
    (focusedInterviewId
      ? summary.chronologicalRounds.find((i) => i.id === focusedInterviewId)
      : null) ?? summary.currentInterview;

  const appliedDateFormatted = new Date(
    application.appliedAt
  ).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const handleCancelFormSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!cancellingInterviewId) {
      return;
    }
    if (!cancelReason.trim()) {
      setCancelValidationError('Please enter a cancellation reason.');
      return;
    }
    setCancelValidationError(null);
    await onCancelInterview(cancellingInterviewId, cancelReason.trim());
    setCancellingInterviewId(null);
    setCancelReason('');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-ink/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="applicant-drawer-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex h-full w-full max-w-3xl flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="applicant-drawer-title"
                className="truncate text-lg font-bold text-ink"
              >
                {name}
              </h2>
              <StatusBadge status={application.status} />
              {summary.currentInterview && (
                <InterviewStatusBadge status={summary.currentInterview.status} />
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-ink/70">
              {email} · {jobTitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close applicant details"
            className="shrink-0 rounded-md p-1.5 text-ink/60 hover:bg-paper hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Unread live notifications for this applicant */}
        {unreadNotifications.length > 0 && (
          <div className="border-b border-indigo-200 bg-indigo-50/70 px-5 py-2.5 sm:px-6">
            <div className="space-y-1.5">
              {unreadNotifications.slice(0, 3).map((notif) => (
                <div
                  key={notif.id}
                  className="flex items-start justify-between gap-2 text-xs text-ink"
                >
                  <div className="flex items-start gap-2">
                    <Bell className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                    <div>
                      <span className="font-semibold">{notif.title}: </span>
                      <span className="text-ink/80">{notif.message}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onMarkNotificationRead(notif.id)}
                    className="shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold text-brand hover:bg-brand/10"
                  >
                    Mark read
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Section tabs */}
        <div
          role="tablist"
          aria-label="Applicant detail sections"
          className="flex overflow-x-auto border-b border-line bg-paper/40 px-4 sm:px-6"
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const badgeCount =
              tab.id === 'history' && summary.chronologicalRounds.length > 0
                ? summary.chronologicalRounds.length
                : tab.id === 'interviews' && summary.hasPendingReschedule
                  ? summary.pendingRescheduleRequests.length
                  : null;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setActiveTab(tab.id);
                  setConfirmDecisionStatus(null);
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-3 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'border-brand text-brand'
                    : 'border-transparent text-ink/70 hover:text-ink'
                }`}
              >
                <span>{tab.label}</span>
                {badgeCount !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                      tab.id === 'interviews'
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'bg-white text-ink/75 border border-line'
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {actionError && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-alert/20 bg-alert/10 px-4 py-3 text-xs font-medium text-alert"
            >
              {actionError}
            </div>
          )}

          {/* A. Student Overview */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <section className="rounded-xl border border-line bg-white p-4">
                <div className="mb-3 flex items-center gap-2">
                  <UserRound className="h-4 w-4 text-brand" />
                  <h3 className="text-sm font-bold text-ink">
                    Student overview
                  </h3>
                </div>

                <dl className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-ink/60">Name</dt>
                    <dd className="mt-0.5 font-semibold text-ink">{name}</dd>
                  </div>
                  <div>
                    <dt className="text-ink/60">Email</dt>
                    <dd className="mt-0.5 break-all font-semibold text-ink">
                      {email}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink/60">Application status</dt>
                    <dd className="mt-1">
                      <StatusBadge status={application.status} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink/60">Branch</dt>
                    <dd className="mt-0.5 font-semibold text-ink">
                      {profile ? profile.branch : 'Not set'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink/60">CGPA</dt>
                    <dd className="mt-0.5 font-semibold text-ink">
                      {profile ? profile.cgpa : 'Not set'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink/60">Active backlogs</dt>
                    <dd className="mt-0.5 font-semibold text-ink">
                      {profile ? profile.activeBacklogs : 'Not set'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink/60">Applied on</dt>
                    <dd className="mt-0.5 font-semibold text-ink">
                      {appliedDateFormatted}
                    </dd>
                  </div>
                  {application.decisionAt && (
                    <div>
                      <dt className="text-ink/60">Decision date</dt>
                      <dd className="mt-0.5 font-semibold text-ink">
                        {new Date(application.decisionAt).toLocaleDateString(
                          'en-IN',
                          {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          }
                        )}
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="mt-4 border-t border-line pt-4">
                  <p className="text-xs font-semibold text-ink/70">Skills</p>
                  {profile && profile.skills.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {profile.skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-full bg-paper px-2.5 py-0.5 text-xs font-medium text-ink/85"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-xs italic text-ink/60">
                      No skills listed in student profile.
                    </p>
                  )}
                </div>
              </section>

              <section className="rounded-xl border border-line bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-brand" />
                    <h3 className="text-sm font-bold text-ink">
                      Eligibility status
                    </h3>
                  </div>
                  {eligibility && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        eligibility.eligible
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {eligibility.eligible
                        ? 'Meets all criteria'
                        : 'Does not meet all criteria'}
                    </span>
                  )}
                </div>

                {eligibility ? (
                  <ul className="space-y-2 text-xs">
                    {eligibility.checks.map((check) => (
                      <li
                        key={check.rule}
                        className="flex items-start gap-2 rounded-md border border-line/70 bg-paper/30 px-3 py-2"
                      >
                        {check.passed ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        ) : (
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                        )}
                        <span className="text-ink/85">{check.message}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs italic text-ink/60">
                    Academic profile has not been completed by this student.
                  </p>
                )}
              </section>

              {summary.currentInterview && (
                <section className="rounded-xl border border-line bg-paper/30 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-ink">
                        Latest interview: Round{' '}
                        {summary.currentInterview.roundNumber} ·{' '}
                        {summary.currentInterview.title}
                      </p>
                      <p className="mt-0.5 text-xs text-ink/70">
                        {summary.currentInterview.interviewDate} ·{' '}
                        {formatTimeRange(
                          summary.currentInterview.startTime,
                          summary.currentInterview.endTime
                        )}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setFocusedInterviewId(summary.currentInterview!.id);
                        setActiveTab('interviews');
                      }}
                      className="text-xs"
                    >
                      View interview
                    </Button>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* B. Resume */}
          {activeTab === 'resume' && (
            <section className="rounded-xl border border-line bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-brand" />
                  <h3 className="text-sm font-bold text-ink">
                    Candidate resume
                  </h3>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    resume
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border border-line bg-paper text-ink/70'
                  }`}
                >
                  {resume ? 'Uploaded' : 'Not uploaded'}
                </span>
              </div>

              {resume ? (
                <div className="mt-4 space-y-4">
                  <dl className="grid gap-3 rounded-lg border border-line bg-paper/40 p-4 text-xs sm:grid-cols-3">
                    <div>
                      <dt className="text-ink/60">Filename</dt>
                      <dd className="mt-0.5 break-all font-semibold text-ink">
                        {resume.fileName}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink/60">File size</dt>
                      <dd className="mt-0.5 font-semibold text-ink">
                        {formatFileSize(resume.fileSize)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink/60">Uploaded on</dt>
                      <dd className="mt-0.5 font-semibold text-ink">
                        {formatUploadDate(resume.uploadedAt)}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      onClick={() => void onViewResume(application.id, resume.fileName)}
                      isLoading={resumeBusy}
                      loadingText="Loading preview..."
                      className="gap-1.5 text-xs"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>View Resume</span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() =>
                        void onDownloadResume(application.id, resume.fileName)
                      }
                      disabled={resumeBusy}
                      className="gap-1.5 text-xs"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download Resume</span>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-lg border border-dashed border-line bg-paper/30 p-6 text-center">
                  <p className="text-sm font-medium text-ink">
                    No resume uploaded
                  </p>
                  <p className="mt-1 text-xs text-ink/65">
                    This candidate has not attached a PDF resume to their profile
                    yet.
                  </p>
                </div>
              )}
            </section>
          )}

          {/* C. Interview Management */}
          {activeTab === 'interviews' && (
            <div className="space-y-4">
              {isLoadingInterviews ? (
                <div className="rounded-xl border border-line bg-white p-6 text-center text-xs text-ink/65">
                  Loading interview details...
                </div>
              ) : !displayedInterview ? (
                <div className="rounded-xl border border-line bg-white p-6 text-center">
                  <p className="text-sm font-semibold text-ink">
                    No interview scheduled yet
                  </p>
                  <p className="mt-1 text-xs text-ink/65">
                    {summary.canScheduleInterview
                      ? 'This applicant is eligible for an interview invitation.'
                      : 'Shortlist this applicant first to schedule an interview.'}
                  </p>
                  {summary.canScheduleInterview && (
                    <div className="mt-4">
                      <Button
                        type="button"
                        onClick={() => onOpenScheduleModal(application.id, name)}
                        className="gap-1.5 text-xs"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        <span>Schedule Interview</span>
                      </Button>
                    </div>
                  )}
                  {summary.canShortlistCandidate && (
                    <div className="mt-4">
                      <Button
                        type="button"
                        onClick={() =>
                          onUpdateStatus(application.id, 'SHORTLISTED')
                        }
                        isLoading={statusBusy}
                        loadingText="Shortlisting..."
                        className="text-xs"
                      >
                        Shortlist candidate
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-line bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-ink">
                          {displayedInterview.title}
                        </h3>
                        <span className="rounded bg-paper px-2 py-0.5 text-xs font-medium text-ink/80">
                          Round {displayedInterview.roundNumber} ·{' '}
                          {INTERVIEW_ROUND_LABELS[displayedInterview.interviewRound]}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ink/70">
                        Student response:{' '}
                        <span className="font-semibold text-ink">
                          {formatStudentResponseLabel(displayedInterview)}
                        </span>
                      </p>
                    </div>
                    <InterviewStatusBadge status={displayedInterview.status} />
                  </div>

                  {summary.chronologicalRounds.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5 border-y border-line py-2.5 text-xs">
                      <span className="mr-1 font-semibold text-ink/70">
                        Round:
                      </span>
                      {summary.chronologicalRounds.map((round) => (
                        <button
                          key={round.id}
                          type="button"
                          onClick={() => setFocusedInterviewId(round.id)}
                          className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                            displayedInterview.id === round.id
                              ? 'bg-brand text-white'
                              : 'bg-paper text-ink/80 hover:bg-paper/80'
                          }`}
                        >
                          Round {round.roundNumber}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid gap-3 rounded-lg border border-line bg-paper/40 p-3.5 text-xs sm:grid-cols-2">
                    <div className="flex items-start gap-2">
                      <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                      <div>
                        <p className="font-semibold text-ink">Date & time</p>
                        <p className="mt-0.5 text-ink/85">
                          {displayedInterview.interviewDate} ·{' '}
                          {formatTimeRange(
                            displayedInterview.startTime,
                            displayedInterview.endTime
                          )}
                        </p>
                        <p className="text-ink/60">
                          {displayedInterview.timezone}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      {displayedInterview.interviewMode === 'ONLINE' ? (
                        <Video className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                      ) : (
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-ink">
                          Mode:{' '}
                          {INTERVIEW_MODE_LABELS[displayedInterview.interviewMode]}
                        </p>
                        {displayedInterview.interviewMode === 'ONLINE' &&
                        displayedInterview.meetingUrl ? (
                          <a
                            href={displayedInterview.meetingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-0.5 inline-flex items-center gap-1 break-all font-medium text-brand hover:underline"
                          >
                            <span>{displayedInterview.meetingUrl}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <p className="mt-0.5 text-ink/85">
                            {displayedInterview.venue || 'Venue pending'}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {displayedInterview.instructions && (
                    <div className="rounded-md border border-line bg-white px-3.5 py-2.5 text-xs text-ink/85">
                      <span className="font-semibold text-ink">
                        Instructions:{' '}
                      </span>
                      {displayedInterview.instructions}
                    </div>
                  )}

                  {displayedInterview.rescheduleRequests
                    .filter((req) => req.status === 'PENDING')
                    .map((req) => (
                      <div
                        key={req.id}
                        className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-4 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-ink">
                              Pending reschedule alert · {name}
                            </p>
                            <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                              {RESCHEDULE_REASON_CATEGORY_LABELS[
                                req.reasonCategory
                              ] ?? req.reasonCategory}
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
                        <div className="mt-2 grid gap-2 rounded-md border border-indigo-100 bg-white/80 p-2.5 sm:grid-cols-2">
                          <div>
                            <p className="text-ink/60">
                              Original interview date/time
                            </p>
                            <p className="font-semibold text-ink">
                              {req.originalDate ??
                                displayedInterview.interviewDate}{' '}
                              ·{' '}
                              {formatTimeRange(
                                req.originalStartTime ??
                                  displayedInterview.startTime,
                                req.originalEndTime ?? displayedInterview.endTime
                              )}
                            </p>
                          </div>
                          <div>
                            <p className="text-ink/60">
                              Requested new date/time
                            </p>
                            <p className="font-semibold text-brand">
                              {req.proposedDate} ·{' '}
                              {formatTimeRange(
                                req.proposedStartTime,
                                req.proposedEndTime
                              )}
                            </p>
                          </div>
                        </div>
                        <p className="mt-2 text-ink/85">
                          <span className="font-semibold">
                            Student explanation:{' '}
                          </span>
                          {req.reason}
                        </p>
                        {req.additionalMessage && (
                          <p className="mt-1 text-ink/80">
                            <span className="font-semibold">
                              Additional message:{' '}
                            </span>
                            {req.additionalMessage}
                          </p>
                        )}
                        <div className="mt-2.5">
                          <input
                            type="text"
                            value={reviewerNotes[req.id] ?? ''}
                            onChange={(e) =>
                              setReviewerNotes((prev) => ({
                                ...prev,
                                [req.id]: e.target.value,
                              }))
                            }
                            placeholder="Optional explanation or reviewer note..."
                            className="w-full rounded-md border border-line bg-white px-2.5 py-1.5 text-xs text-ink focus:border-brand focus:outline-none"
                          />
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          <Button
                            type="button"
                            onClick={() =>
                              void onApproveReschedule(
                                displayedInterview.id,
                                req.id,
                                reviewerNotes[req.id]
                              )
                            }
                            disabled={interviewBusy}
                            className="gap-1 px-2.5 py-1 text-xs"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Approve proposed time</span>
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                              if (onProposeAlternative) {
                                setAltValidationError(null);
                                setAltDate(req.proposedDate);
                                setAltStartTime(
                                  req.proposedStartTime.slice(0, 5)
                                );
                                setAltEndTime(req.proposedEndTime.slice(0, 5));
                                setProposingRequestId(
                                  proposingRequestId === req.id ? null : req.id
                                );
                              } else {
                                onOpenRescheduleModal(displayedInterview);
                              }
                            }}
                            disabled={interviewBusy}
                            className="gap-1 px-2.5 py-1 text-xs"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Propose alternative time</span>
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() =>
                              void onRejectReschedule(
                                displayedInterview.id,
                                req.id,
                                reviewerNotes[req.id]
                              )
                            }
                            disabled={interviewBusy}
                            className="gap-1 border-alert/30 px-2.5 py-1 text-xs text-alert hover:bg-alert/5"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Reject request</span>
                          </Button>
                        </div>

                        {proposingRequestId === req.id &&
                          onProposeAlternative && (
                            <div className="mt-3 space-y-2.5 rounded-md border border-indigo-200 bg-white p-3">
                              <p className="font-semibold text-ink">
                                Propose alternative date &amp; time (keeps
                                original schedule unchanged until student confirms)
                              </p>
                              <div className="grid gap-2 sm:grid-cols-3">
                                <div>
                                  <label
                                    htmlFor={`alt-date-${req.id}`}
                                    className="block text-[11px] font-semibold text-ink/75"
                                  >
                                    Alternative date
                                  </label>
                                  <input
                                    id={`alt-date-${req.id}`}
                                    type="date"
                                    value={altDate}
                                    onChange={(e) => setAltDate(e.target.value)}
                                    className="mt-1 w-full rounded border border-line px-2 py-1 text-xs text-ink"
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor={`alt-start-${req.id}`}
                                    className="block text-[11px] font-semibold text-ink/75"
                                  >
                                    Start ({displayedInterview.timezone})
                                  </label>
                                  <input
                                    id={`alt-start-${req.id}`}
                                    type="time"
                                    value={altStartTime}
                                    onChange={(e) =>
                                      setAltStartTime(e.target.value)
                                    }
                                    className="mt-1 w-full rounded border border-line px-2 py-1 text-xs text-ink"
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor={`alt-end-${req.id}`}
                                    className="block text-[11px] font-semibold text-ink/75"
                                  >
                                    End ({displayedInterview.timezone})
                                  </label>
                                  <input
                                    id={`alt-end-${req.id}`}
                                    type="time"
                                    value={altEndTime}
                                    onChange={(e) =>
                                      setAltEndTime(e.target.value)
                                    }
                                    className="mt-1 w-full rounded border border-line px-2 py-1 text-xs text-ink"
                                  />
                                </div>
                              </div>
                              {altValidationError && (
                                <p className="text-xs font-medium text-alert">
                                  {altValidationError}
                                </p>
                              )}
                              <div className="flex justify-end gap-2">
                                <Button
                                  type="button"
                                  variant="secondary"
                                  onClick={() => setProposingRequestId(null)}
                                  className="px-2.5 py-1 text-xs"
                                >
                                  Cancel
                                </Button>
                                <Button
                                  type="button"
                                  isLoading={interviewBusy}
                                  loadingText="Sending proposal..."
                                  onClick={() => {
                                    const payload: ProposeAlternativeInput = {
                                      alternativeDate: altDate,
                                      alternativeStartTime: altStartTime,
                                      alternativeEndTime: altEndTime,
                                      reviewerNote:
                                        reviewerNotes[req.id]?.trim() || null,
                                    };
                                    const err = validateAlternativeProposal(
                                      payload,
                                      displayedInterview.timezone
                                    );
                                    if (err) {
                                      setAltValidationError(err);
                                      return;
                                    }
                                    setAltValidationError(null);
                                    void onProposeAlternative(
                                      displayedInterview.id,
                                      req.id,
                                      payload
                                    ).then(() => setProposingRequestId(null));
                                  }}
                                  className="px-2.5 py-1 text-xs"
                                >
                                  Send alternative proposal
                                </Button>
                              </div>
                            </div>
                          )}
                      </div>
                    ))}

                  {displayedInterview.rescheduleRequests.some(
                    (req) => req.status !== 'PENDING'
                  ) && (
                    <div className="space-y-2 rounded-lg border border-line bg-paper/30 p-3 text-xs">
                      <p className="font-semibold text-ink">
                        Rescheduling audit log
                      </p>
                      {displayedInterview.rescheduleRequests
                        .filter((req) => req.status !== 'PENDING')
                        .map((req) => (
                          <div
                            key={req.id}
                            className="rounded border border-line bg-white p-2.5 text-ink/80"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-ink">
                                {RESCHEDULE_REASON_CATEGORY_LABELS[
                                  req.reasonCategory
                                ] ?? req.reasonCategory}{' '}
                                · {RESCHEDULE_STATUS_LABELS[req.status] ?? req.status}
                              </span>
                              {req.reviewedAt && (
                                <span className="text-[11px] text-ink/60">
                                  Decided{' '}
                                  {new Date(req.reviewedAt).toLocaleString(
                                    undefined,
                                    {
                                      month: 'short',
                                      day: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    }
                                  )}
                                </span>
                              )}
                            </div>
                            <p className="mt-1">
                              Original:{' '}
                              {req.originalDate ??
                                displayedInterview.interviewDate}{' '}
                              {formatTimeRange(
                                req.originalStartTime ??
                                  displayedInterview.startTime,
                                req.originalEndTime ?? displayedInterview.endTime
                              )}{' '}
                              &rarr; Proposed: {req.proposedDate}{' '}
                              {formatTimeRange(
                                req.proposedStartTime,
                                req.proposedEndTime
                              )}
                            </p>
                            {req.alternativeDate &&
                              req.alternativeStartTime &&
                              req.alternativeEndTime && (
                                <p className="mt-0.5 font-medium text-brand">
                                  Alternative proposed: {req.alternativeDate}{' '}
                                  {formatTimeRange(
                                    req.alternativeStartTime,
                                    req.alternativeEndTime
                                  )}
                                </p>
                              )}
                            {req.finalConfirmedAt && (
                              <p className="mt-0.5 text-[11px] text-emerald-700">
                                Final confirmation:{' '}
                                {new Date(
                                  req.finalConfirmedAt
                                ).toLocaleString(undefined, {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </p>
                            )}
                            <p className="mt-0.5">Reason: {req.reason}</p>
                            {req.reviewerNote && (
                              <p className="mt-0.5 font-medium text-ink">
                                Recruiter response: {req.reviewerNote}
                              </p>
                            )}
                          </div>
                        ))}
                    </div>
                  )}

                  {displayedInterview.feedback && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5 text-xs text-ink/85">
                      <p className="font-bold text-ink">
                        Submitted feedback · Recommendation:{' '}
                        <span className="text-brand">
                          {RECOMMENDATION_LABELS[
                            displayedInterview.feedback.recommendation
                          ]}
                        </span>
                      </p>
                      <p className="mt-1">
                        Tech {displayedInterview.feedback.technicalRating}/5 ·
                        Comm {displayedInterview.feedback.communicationRating}/5 ·
                        Problem{' '}
                        {displayedInterview.feedback.problemSolvingRating}/5 ·
                        Overall {displayedInterview.feedback.overallRating}/5
                      </p>
                      {displayedInterview.feedback.strengths && (
                        <p className="mt-1">
                          <span className="font-semibold">Strengths: </span>
                          {displayedInterview.feedback.strengths}
                        </p>
                      )}
                      {displayedInterview.feedback.improvementAreas && (
                        <p className="mt-1">
                          <span className="font-semibold">
                            Improvement areas:{' '}
                          </span>
                          {displayedInterview.feedback.improvementAreas}
                        </p>
                      )}
                      {displayedInterview.feedback.interviewerNotes && (
                        <p className="mt-1 text-ink/75">
                          <span className="font-semibold">Private notes: </span>
                          {displayedInterview.feedback.interviewerNotes}
                        </p>
                      )}
                    </div>
                  )}

                  {cancellingInterviewId === displayedInterview.id && (
                    <form
                      onSubmit={handleCancelFormSubmit}
                      className="space-y-2.5 rounded-lg border border-alert/30 bg-alert/5 p-3.5 text-xs"
                    >
                      <label
                        htmlFor="drawer-cancel-reason"
                        className="block font-semibold text-ink"
                      >
                        Reason for cancelling interview
                      </label>
                      <textarea
                        id="drawer-cancel-reason"
                        rows={2}
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="Panel unavailable; we will issue a revised invite."
                        className="w-full rounded-md border border-line bg-white px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none"
                      />
                      {cancelValidationError && (
                        <p className="font-medium text-alert">
                          {cancelValidationError}
                        </p>
                      )}
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            setCancellingInterviewId(null);
                            setCancelReason('');
                            setCancelValidationError(null);
                          }}
                          className="text-xs"
                        >
                          Back
                        </Button>
                        <Button
                          type="submit"
                          isLoading={interviewBusy}
                          loadingText="Cancelling..."
                          className="bg-alert text-xs hover:bg-alert/90"
                        >
                          Confirm cancel
                        </Button>
                      </div>
                    </form>
                  )}

                  {/* Context-sensitive interview actions */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                    {summary.activeInterview?.id === displayedInterview.id && (
                      <>
                        {summary.canCompleteInterview && (
                          <Button
                            type="button"
                            onClick={() =>
                              void onCompleteInterview(displayedInterview.id)
                            }
                            isLoading={interviewBusy}
                            loadingText="Completing..."
                            className="gap-1.5 text-xs"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Mark Interview Completed</span>
                          </Button>
                        )}
                        {summary.canReschedule && (
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() =>
                              onOpenRescheduleModal(displayedInterview)
                            }
                            disabled={interviewBusy}
                            className="gap-1.5 text-xs"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Reschedule</span>
                          </Button>
                        )}
                        {summary.canCancelInterview && (
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                              setCancelValidationError(null);
                              setCancelReason('');
                              setCancellingInterviewId(displayedInterview.id);
                            }}
                            disabled={interviewBusy}
                            className="gap-1.5 border-alert/30 text-xs text-alert hover:bg-alert/5"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Cancel</span>
                          </Button>
                        )}
                      </>
                    )}

                    {displayedInterview.status === 'COMPLETED' &&
                      displayedInterview.feedback === null && (
                        <Button
                          type="button"
                          onClick={() => onOpenFeedbackModal(displayedInterview)}
                          disabled={interviewBusy}
                          className="gap-1.5 text-xs"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" />
                          <span>Submit Feedback</span>
                        </Button>
                      )}

                    {summary.canScheduleInterview && (
                      <Button
                        type="button"
                        onClick={() => onOpenScheduleModal(application.id, name)}
                        className="gap-1.5 text-xs"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        <span>
                          {summary.completedRoundsCount > 0
                            ? 'Schedule Next Round'
                            : 'Schedule Interview'}
                        </span>
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* D. Interview History */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-brand" />
                  <h3 className="text-sm font-bold text-ink">
                    Chronological interview history
                  </h3>
                </div>
                {summary.canScheduleInterview && (
                  <Button
                    type="button"
                    onClick={() => onOpenScheduleModal(application.id, name)}
                    className="gap-1.5 text-xs"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    <span>
                      {summary.completedRoundsCount > 0
                        ? 'Schedule Next Round'
                        : 'Schedule Interview'}
                    </span>
                  </Button>
                )}
              </div>

              {summary.chronologicalRounds.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-paper/30 p-6 text-center text-xs text-ink/65">
                  No interview rounds have been created for this application yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {summary.chronologicalRounds.map((round) => (
                    <article
                      key={round.id}
                      className="rounded-xl border border-line bg-white p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-ink">
                            Round {round.roundNumber} ·{' '}
                            {INTERVIEW_ROUND_LABELS[round.interviewRound]} —{' '}
                            {round.title}
                          </p>
                          <p className="mt-0.5 text-ink/70">
                            Scheduled: {round.interviewDate} ·{' '}
                            {formatTimeRange(round.startTime, round.endTime)} (
                            {round.timezone})
                          </p>
                        </div>
                        <InterviewStatusBadge status={round.status} />
                      </div>

                      <dl className="mt-3 grid gap-2 border-t border-line pt-3 sm:grid-cols-2">
                        <div>
                          <dt className="text-ink/60">Student response</dt>
                          <dd className="font-medium text-ink">
                            {formatStudentResponseLabel(round)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink/60">Completion status</dt>
                          <dd className="font-medium text-ink">
                            {round.completedAt
                              ? `Completed (${new Date(
                                  round.completedAt
                                ).toLocaleDateString('en-IN')})`
                              : round.status === 'CANCELLED'
                                ? 'Cancelled'
                                : round.status === 'DECLINED'
                                  ? 'Declined'
                                  : 'Pending completion'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink/60">Feedback availability</dt>
                          <dd className="font-medium text-ink">
                            {round.feedback
                              ? `Submitted (Overall ${round.feedback.overallRating}/5)`
                              : 'Not submitted yet'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink/60">Final recommendation</dt>
                          <dd className="font-medium text-ink">
                            {round.feedback
                              ? RECOMMENDATION_LABELS[
                                  round.feedback.recommendation
                                ]
                              : 'Pending'}
                          </dd>
                        </div>
                      </dl>

                      {round.rescheduleRequests.length > 0 && (
                        <div className="mt-3 border-t border-line pt-2.5 text-[11px] text-ink/75">
                          <span className="font-semibold text-ink">
                            Reschedule requests ({round.rescheduleRequests.length}):{' '}
                          </span>
                          {round.rescheduleRequests
                            .map(
                              (req) =>
                                `${RESCHEDULE_REASON_CATEGORY_LABELS[req.reasonCategory] ?? req.reasonCategory} (${RESCHEDULE_STATUS_LABELS[req.status] ?? req.status}: ${req.proposedDate})`
                            )
                            .join(' · ')}
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            setFocusedInterviewId(round.id);
                            setActiveTab('interviews');
                          }}
                          className="px-2.5 py-1 text-xs"
                        >
                          View Interview
                        </Button>
                        {round.status === 'COMPLETED' &&
                          round.feedback === null && (
                            <Button
                              type="button"
                              onClick={() => onOpenFeedbackModal(round)}
                              className="px-2.5 py-1 text-xs"
                            >
                              Submit Feedback
                            </Button>
                          )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* E. Final Decision */}
          {activeTab === 'decision' && (
            <div className="space-y-4">
              <section className="rounded-xl border border-line bg-white p-5">
                <h3 className="text-sm font-bold text-ink">
                  Current application outcome
                </h3>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <StatusBadge status={application.status} />
                  {application.decisionAt && (
                    <span className="text-xs text-ink/65">
                      Finalized on{' '}
                      {new Date(application.decisionAt).toLocaleString('en-IN')}
                    </span>
                  )}
                </div>

                {!summary.canSelectCandidate &&
                  application.status !== 'SELECTED' &&
                  application.status !== 'REJECTED' &&
                  application.status !== 'WITHDRAWN' && (
                    <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                      Final selection is locked until at least one interview
                      round has been marked as completed.
                    </div>
                  )}

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-line p-3.5">
                    <p className="text-xs font-bold text-ink">Selected</p>
                    <p className="mt-1 text-xs text-ink/65">
                      Offer/select candidate after completed interview.
                    </p>
                    <Button
                      type="button"
                      disabled={!summary.canSelectCandidate || statusBusy}
                      onClick={() => setConfirmDecisionStatus('SELECTED')}
                      className="mt-3 w-full text-xs"
                    >
                      Select candidate
                    </Button>
                  </div>

                  <div className="rounded-lg border border-line p-3.5">
                    <p className="text-xs font-bold text-ink">Further Round</p>
                    <p className="mt-1 text-xs text-ink/65">
                      Schedule an additional round after prior completion.
                    </p>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!summary.canScheduleNextRound || statusBusy}
                      onClick={() => onOpenScheduleModal(application.id, name)}
                      className="mt-3 w-full text-xs"
                    >
                      Schedule next round
                    </Button>
                  </div>

                  <div className="rounded-lg border border-line p-3.5">
                    <p className="text-xs font-bold text-ink">Rejected</p>
                    <p className="mt-1 text-xs text-ink/65">
                      Close this application as rejected.
                    </p>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!summary.canRejectCandidate || statusBusy}
                      onClick={() => setConfirmDecisionStatus('REJECTED')}
                      className="mt-3 w-full border-alert/30 text-xs text-alert hover:bg-alert/5"
                    >
                      Reject candidate
                    </Button>
                  </div>
                </div>

                {summary.canShortlistCandidate && (
                  <div className="mt-4 border-t border-line pt-4">
                    <Button
                      type="button"
                      disabled={statusBusy}
                      onClick={() =>
                        onUpdateStatus(application.id, 'SHORTLISTED')
                      }
                      className="text-xs"
                    >
                      Shortlist candidate
                    </Button>
                  </div>
                )}

                {confirmDecisionStatus && (
                  <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                    <p className="font-semibold">
                      Confirm final decision:{' '}
                      {confirmDecisionStatus === 'SELECTED'
                        ? 'Select candidate'
                        : 'Reject candidate'}
                    </p>
                    <p className="mt-1 text-ink/75">
                      This will update the student&apos;s application status to{' '}
                      {confirmDecisionStatus} and send an in-app notification.
                    </p>
                    <div className="mt-3 flex gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setConfirmDecisionStatus(null)}
                        disabled={statusBusy}
                        className="text-xs"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        isLoading={statusBusy}
                        loadingText="Updating..."
                        onClick={() => {
                          onUpdateStatus(
                            application.id,
                            confirmDecisionStatus
                          );
                          setConfirmDecisionStatus(null);
                        }}
                        className={`text-xs ${
                          confirmDecisionStatus === 'REJECTED'
                            ? 'bg-alert hover:bg-alert/90'
                            : ''
                        }`}
                      >
                        Confirm decision
                      </Button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
