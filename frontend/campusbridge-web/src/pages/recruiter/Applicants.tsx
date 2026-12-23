import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  CalendarPlus,
  ChevronRight,
  FileText,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ApplicantDetailsDrawer,
  type ApplicantDetailsTab,
} from '../../components/ApplicantDetailsDrawer';
import { Button } from '../../components/Button';
import { InterviewFeedbackModal } from '../../components/InterviewFeedbackModal';
import { PdfPreviewModal } from '../../components/PdfPreviewModal';
import { ScheduleInterviewModal } from '../../components/ScheduleInterviewModal';
import { InterviewStatusBadge, StatusBadge } from '../../components/StatusBadge';
import { evaluateEligibility } from '../../features/eligibility/evaluateEligibility';
import {
  useApproveRescheduleRequest,
  useCancelInterview,
  useCompleteInterview,
  useProposeAlternativeSlot,
  useRecruiterInterviews,
  useRejectRescheduleRequest,
  useRescheduleInterview,
  useScheduleInterview,
  useSubmitInterviewFeedback,
} from '../../features/interviews/useInterviews';
import {
  useMarkNotificationRead,
  useNotifications,
} from '../../features/notifications/useNotifications';
import {
  deriveApplicantInterviewSummary,
  getNotificationsForApplicant,
  groupInterviewsByApplication,
} from '../../features/recruiter/applicantDetailsHelpers';
import {
  useJobApplicants,
  useUpdateStatus,
} from '../../features/recruiter/useRecruiter';
import { getJobById } from '../../services/jobService';
import { downloadApplicantResumeBlob } from '../../services/resumeService';
import type {
  ApplicationStatus,
  EligibilityRule,
  EligibilityRuleKey,
  InterviewFeedbackInput,
  RecruiterInterview,
  RescheduleInterviewInput,
  ScheduleInterviewInput,
  StudentProfile,
} from '../../types';

function getEligibilitySummary(
  profile: StudentProfile | null,
  rules: EligibilityRule
): { text: string; meets: boolean } {
  if (!profile) {
    return { text: 'No profile', meets: false };
  }

  const result = evaluateEligibility(profile, rules);
  if (result.eligible) {
    return { text: 'Meets all criteria', meets: true };
  }

  const ruleNameMap: Record<EligibilityRuleKey, string> = {
    BRANCH: 'Branch',
    CGPA: 'CGPA',
    BACKLOGS: 'Backlogs',
    SKILLS: 'Skills',
  };

  const misses = result.checks
    .filter((c) => !c.passed)
    .map((c) => ruleNameMap[c.rule]);

  return {
    text: `Misses: ${misses.join(', ')}`,
    meets: false,
  };
}

export function Applicants(): ReactElement {
  const { jobId = '' } = useParams<{ jobId: string }>();

  const {
    data: job,
    isLoading: isJobLoading,
    error: jobError,
  } = useQuery({
    queryKey: ['job', jobId],
    queryFn: () => getJobById(jobId),
    enabled: Boolean(jobId),
  });

  const {
    data: applicants = [],
    isLoading: isAppsLoading,
    isFetching: isAppsFetching,
    error: appsError,
    refetch: refetchApps,
  } = useJobApplicants(jobId);

  const {
    data: jobInterviews = [],
    isLoading: isInterviewsLoading,
    isFetching: isInterviewsFetching,
    refetch: refetchInterviews,
  } = useRecruiterInterviews({ jobId: jobId || undefined });

  const { data: allNotifications = [], refetch: refetchNotifications } =
    useNotifications();
  const markNotificationRead = useMarkNotificationRead();

  const updateStatusMutation = useUpdateStatus(jobId);
  const scheduleInterviewMutation = useScheduleInterview();
  const rescheduleMutation = useRescheduleInterview();
  const cancelMutation = useCancelInterview();
  const completeMutation = useCompleteInterview();
  const feedbackMutation = useSubmitInterviewFeedback();
  const approveRescheduleMutation = useApproveRescheduleRequest();
  const rejectRescheduleMutation = useRejectRescheduleRequest();
  const proposeAlternativeMutation = useProposeAlternativeSlot();

  const [updatingAppId, setUpdatingAppId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [resumeBusyId, setResumeBusyId] = useState<string | null>(null);

  const [selectedApplicationId, setSelectedApplicationId] = useState<
    string | null
  >(null);
  const [drawerInitialTab, setDrawerInitialTab] =
    useState<ApplicantDetailsTab>('overview');

  const [scheduleTarget, setScheduleTarget] = useState<{
    applicationId: string;
    studentName: string;
  } | null>(null);
  const [rescheduleTarget, setRescheduleTarget] =
    useState<RecruiterInterview | null>(null);
  const [feedbackTarget, setFeedbackTarget] =
    useState<RecruiterInterview | null>(null);

  const [previewState, setPreviewState] = useState<{
    applicationId: string;
    fileName: string;
    url: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (previewState?.url) {
        URL.revokeObjectURL(previewState.url);
      }
    };
  }, [previewState]);

  const interviewsByApplication = useMemo(
    () => groupInterviewsByApplication(jobInterviews),
    [jobInterviews]
  );

  const filteredApplicants = useMemo(() => {
    if (statusFilter === 'ALL') {
      return applicants;
    }
    return applicants.filter((app) => app.application.status === statusFilter);
  }, [applicants, statusFilter]);

  const selectedApplicant = useMemo(
    () =>
      applicants.find(
        (item) => item.application.id === selectedApplicationId
      ) ?? null,
    [applicants, selectedApplicationId]
  );

  const jobUnreadNotifications = useMemo(() => {
    const appIds = new Set(applicants.map((a) => a.application.id));
    const intIds = new Set(jobInterviews.map((i) => i.id));
    return allNotifications.filter(
      (n) =>
        !n.read &&
        ((n.relatedApplicationId !== null && appIds.has(n.relatedApplicationId)) ||
          (n.relatedInterviewId !== null && intIds.has(n.relatedInterviewId)))
    );
  }, [allNotifications, applicants, jobInterviews]);

  const openDetails = (
    applicationId: string,
    tab: ApplicantDetailsTab = 'overview'
  ): void => {
    setActionError(null);
    setDrawerInitialTab(tab);
    setSelectedApplicationId(applicationId);
  };

  const handleRefreshAll = (): void => {
    void refetchApps();
    void refetchInterviews();
    void refetchNotifications();
  };

  const handleStatusChange = (
    applicationId: string,
    newStatus: ApplicationStatus
  ): void => {
    setActionError(null);
    setUpdatingAppId(applicationId);

    updateStatusMutation.mutate(
      { applicationId, newStatus },
      {
        onError: (err) => {
          setActionError(
            err instanceof Error ? err.message : 'Could not update applicant status.'
          );
        },
        onSettled: () => {
          setUpdatingAppId(null);
        },
      }
    );
  };

  const handleViewResume = async (
    applicationId: string,
    fileName: string
  ): Promise<void> => {
    setActionError(null);
    setResumeBusyId(applicationId);
    try {
      const blob = await downloadApplicantResumeBlob(applicationId, true);
      if (previewState?.url) {
        URL.revokeObjectURL(previewState.url);
      }
      const url = URL.createObjectURL(blob);
      setPreviewState({ applicationId, fileName, url });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not preview applicant resume.'
      );
    } finally {
      setResumeBusyId(null);
    }
  };

  const handleDownloadResume = async (
    applicationId: string,
    fileName: string
  ): Promise<void> => {
    setActionError(null);
    setResumeBusyId(applicationId);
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
        err instanceof Error ? err.message : 'Could not download applicant resume.'
      );
    } finally {
      setResumeBusyId(null);
    }
  };

  const handleClosePreview = (): void => {
    if (previewState?.url) {
      URL.revokeObjectURL(previewState.url);
    }
    setPreviewState(null);
  };

  const interviewMutationBusy =
    scheduleInterviewMutation.isPending ||
    rescheduleMutation.isPending ||
    cancelMutation.isPending ||
    completeMutation.isPending ||
    feedbackMutation.isPending ||
    approveRescheduleMutation.isPending ||
    rejectRescheduleMutation.isPending ||
    proposeAlternativeMutation.isPending;

  const errorMessage =
    (appsError instanceof Error ? appsError.message : null) ||
    (jobError instanceof Error ? jobError.message : null);

  const isLoading = isJobLoading || isAppsLoading;

  return (
    <div className="max-w-4xl">
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <Link
            to="/recruiter/jobs"
            className="text-xs font-semibold text-brand hover:underline"
          >
            &larr; Back to your jobs
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {job ? `Applicants for ${job.title}` : 'Job applicants'}
          </h1>
          <p className="mt-1 text-sm text-ink/70">
            Review candidates, inspect resumes, schedule interviews, and record
            final decisions in one place.
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          onClick={handleRefreshAll}
          disabled={isAppsFetching || isInterviewsFetching}
          className="gap-1.5 self-start text-xs sm:self-auto"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${
              isAppsFetching || isInterviewsFetching ? 'animate-spin' : ''
            }`}
          />
          <span>Refresh status</span>
        </Button>
      </div>

      {jobUnreadNotifications.length > 0 && (
        <div className="mb-4 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-ink">
            <Bell className="h-3.5 w-3.5 text-brand" />
            <span>
              Live candidate updates ({jobUnreadNotifications.length})
            </span>
          </div>
          <div className="mt-2 space-y-1.5">
            {jobUnreadNotifications.slice(0, 3).map((notif) => (
              <div
                key={notif.id}
                className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink/85"
              >
                <span>{notif.message}</span>
                <div className="flex items-center gap-2">
                  {notif.relatedApplicationId && (
                    <button
                      type="button"
                      onClick={() => {
                        markNotificationRead.mutate(notif.id);
                        openDetails(notif.relatedApplicationId!, 'interviews');
                      }}
                      className="font-semibold text-brand hover:underline"
                    >
                      Open applicant
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => markNotificationRead.mutate(notif.id)}
                    className="text-ink/60 hover:text-ink"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {actionError && !selectedApplicant && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-alert/20 bg-alert/10 p-3 text-sm text-alert"
        >
          {actionError}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-md border border-alert/20 bg-alert/10 p-4 text-sm text-alert"
        >
          {errorMessage}
        </div>
      )}

      {isLoading && (
        <div className="py-8 text-sm text-ink/70">Loading applicants...</div>
      )}

      {!errorMessage && !isLoading && (
        <>
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm text-ink/70">
              Showing {filteredApplicants.length} of {applicants.length}{' '}
              {applicants.length === 1 ? 'applicant' : 'applicants'}
            </span>

            <div className="flex items-center gap-2">
              <label
                htmlFor="status-filter"
                className="text-xs font-medium text-ink"
              >
                Status:
              </label>
              <select
                id="status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-md border border-line bg-white px-3 py-1.5 text-xs text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              >
                <option value="ALL">All</option>
                <option value="APPLIED">Applied</option>
                <option value="SHORTLISTED">Shortlisted</option>
                <option value="INTERVIEW_SCHEDULED">Interview scheduled</option>
                <option value="INTERVIEW_CONFIRMED">Interview confirmed</option>
                <option value="INTERVIEW_COMPLETED">Interview completed</option>
                <option value="SELECTED">Selected</option>
                <option value="REJECTED">Rejected</option>
                <option value="WITHDRAWN">Withdrawn</option>
              </select>
            </div>
          </div>

          {filteredApplicants.length === 0 ? (
            <div className="rounded-lg border border-line bg-white p-8 text-center sm:p-12">
              <h2 className="text-lg font-bold text-ink">No applicants yet</h2>
              <p className="mt-1 text-sm text-ink/70">
                Students who apply will show up here.
              </p>
              <div className="mt-4">
                <Button variant="secondary" onClick={handleRefreshAll}>
                  Refresh list
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredApplicants.map((applicant) => {
                const { application, name, email, profile, resume } = applicant;
                const formattedDate = new Date(
                  application.appliedAt
                ).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                });

                const summary = job
                  ? getEligibilitySummary(profile, job.rules)
                  : { text: 'Unknown', meets: false };

                const appInterviews =
                  interviewsByApplication[application.id] ?? [];
                const interviewSummary = deriveApplicantInterviewSummary(
                  application.status,
                  appInterviews
                );

                return (
                  <article
                    key={application.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-line bg-white p-4 shadow-xs transition-colors hover:border-brand/40 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openDetails(application.id, 'overview')}
                          className="text-left text-base font-bold text-ink hover:text-brand hover:underline"
                        >
                          {name}
                        </button>
                        <StatusBadge status={application.status} />
                        {interviewSummary.currentInterview && (
                          <InterviewStatusBadge
                            status={interviewSummary.currentInterview.status}
                          />
                        )}
                      </div>

                      <p className="mt-0.5 text-xs text-ink/65">{email}</p>

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink/75">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            summary.meets
                              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border border-line bg-paper text-ink/70'
                          }`}
                        >
                          {summary.text}
                        </span>
                        <span>·</span>
                        <span>
                          {profile
                            ? `${profile.branch} · CGPA ${profile.cgpa}`
                            : 'No academic profile'}
                        </span>
                        <span>·</span>
                        <span>Applied {formattedDate}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <FileText className="h-3 w-3 text-brand" />
                          <span>
                            {resume ? 'Resume uploaded' : 'No resume'}
                          </span>
                        </span>
                        {interviewSummary.chronologicalRounds.length > 0 && (
                          <>
                            <span>·</span>
                            <span>
                              {interviewSummary.chronologicalRounds.length}{' '}
                              {interviewSummary.chronologicalRounds.length === 1
                                ? 'round'
                                : 'rounds'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {interviewSummary.hasPendingReschedule && (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() =>
                            openDetails(application.id, 'interviews')
                          }
                          className="border-indigo-200 bg-indigo-50 text-xs text-indigo-700 hover:bg-indigo-100"
                        >
                          Review reschedule
                        </Button>
                      )}

                      {interviewSummary.canShortlistCandidate && (
                        <Button
                          type="button"
                          onClick={() =>
                            handleStatusChange(application.id, 'SHORTLISTED')
                          }
                          disabled={updatingAppId === application.id}
                          className="text-xs"
                        >
                          Shortlist
                        </Button>
                      )}

                      {interviewSummary.canScheduleInterview && (
                        <Button
                          type="button"
                          onClick={() =>
                            setScheduleTarget({
                              applicationId: application.id,
                              studentName: name,
                            })
                          }
                          className="gap-1.5 text-xs"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                          <span>Schedule interview</span>
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => openDetails(application.id, 'overview')}
                        className="gap-1 text-xs"
                      >
                        <span>View Details</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {selectedApplicant && job && (
        <ApplicantDetailsDrawer
          key={`${selectedApplicant.application.id}-${drawerInitialTab}`}
          applicant={selectedApplicant}
          jobTitle={job.title}
          jobRules={job.rules}
          interviews={
            interviewsByApplication[selectedApplicant.application.id] ?? []
          }
          notifications={getNotificationsForApplicant(
            allNotifications,
            selectedApplicant.application.id,
            interviewsByApplication[selectedApplicant.application.id] ?? []
          )}
          initialTab={drawerInitialTab}
          isLoadingInterviews={isInterviewsLoading}
          resumeBusy={resumeBusyId === selectedApplicant.application.id}
          statusBusy={updatingAppId === selectedApplicant.application.id}
          interviewBusy={interviewMutationBusy}
          actionError={actionError}
          onClose={() => setSelectedApplicationId(null)}
          onMarkNotificationRead={(id) => markNotificationRead.mutate(id)}
          onViewResume={handleViewResume}
          onDownloadResume={handleDownloadResume}
          onUpdateStatus={handleStatusChange}
          onOpenScheduleModal={(applicationId, studentName) =>
            setScheduleTarget({ applicationId, studentName })
          }
          onOpenRescheduleModal={(interview) => setRescheduleTarget(interview)}
          onCancelInterview={async (interviewId, reason) => {
            setActionError(null);
            try {
              await cancelMutation.mutateAsync({ interviewId, reason });
            } catch (err) {
              setActionError(
                err instanceof Error
                  ? err.message
                  : 'Unable to cancel interview.'
              );
            }
          }}
          onCompleteInterview={async (interviewId) => {
            setActionError(null);
            try {
              await completeMutation.mutateAsync(interviewId);
            } catch (err) {
              setActionError(
                err instanceof Error
                  ? err.message
                  : 'Unable to mark interview completed.'
              );
            }
          }}
          onOpenFeedbackModal={(interview) => setFeedbackTarget(interview)}
          onApproveReschedule={async (interviewId, requestId, reviewerNote) => {
            setActionError(null);
            try {
              await approveRescheduleMutation.mutateAsync({
                interviewId,
                requestId,
                reviewerNote,
              });
            } catch (err) {
              setActionError(
                err instanceof Error
                  ? err.message
                  : 'Unable to approve reschedule request.'
              );
            }
          }}
          onRejectReschedule={async (interviewId, requestId, reviewerNote) => {
            setActionError(null);
            try {
              await rejectRescheduleMutation.mutateAsync({
                interviewId,
                requestId,
                reviewerNote,
              });
            } catch (err) {
              setActionError(
                err instanceof Error
                  ? err.message
                  : 'Unable to reject reschedule request.'
              );
            }
          }}
          onProposeAlternative={async (interviewId, requestId, payload) => {
            setActionError(null);
            try {
              await proposeAlternativeMutation.mutateAsync({
                interviewId,
                requestId,
                payload,
              });
            } catch (err) {
              setActionError(
                err instanceof Error
                  ? err.message
                  : 'Unable to propose alternative interview time.'
              );
            }
          }}
        />
      )}

      <ScheduleInterviewModal
        isOpen={Boolean(scheduleTarget)}
        mode="schedule"
        candidateName={scheduleTarget?.studentName ?? ''}
        jobTitle={job?.title ?? ''}
        isSubmitting={scheduleInterviewMutation.isPending}
        errorMessage={
          scheduleInterviewMutation.error instanceof Error
            ? scheduleInterviewMutation.error.message
            : null
        }
        onClose={() => setScheduleTarget(null)}
        onSubmitSchedule={async (payload: ScheduleInterviewInput) => {
          if (!scheduleTarget) {
            return;
          }
          await scheduleInterviewMutation.mutateAsync({
            applicationId: scheduleTarget.applicationId,
            payload,
          });
          setScheduleTarget(null);
        }}
      />

      <ScheduleInterviewModal
        isOpen={Boolean(rescheduleTarget)}
        mode="reschedule"
        candidateName={rescheduleTarget?.studentName ?? ''}
        jobTitle={job?.title ?? ''}
        existingInterview={rescheduleTarget}
        isSubmitting={rescheduleMutation.isPending}
        errorMessage={
          rescheduleMutation.error instanceof Error
            ? rescheduleMutation.error.message
            : null
        }
        onClose={() => setRescheduleTarget(null)}
        onSubmitReschedule={async (payload: RescheduleInterviewInput) => {
          if (!rescheduleTarget) {
            return;
          }
          await rescheduleMutation.mutateAsync({
            interviewId: rescheduleTarget.id,
            payload,
          });
          setRescheduleTarget(null);
        }}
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
        onSubmit={async (payload: InterviewFeedbackInput) => {
          if (!feedbackTarget) {
            return;
          }
          await feedbackMutation.mutateAsync({
            interviewId: feedbackTarget.id,
            payload,
          });
          setFeedbackTarget(null);
        }}
      />

      <PdfPreviewModal
        isOpen={Boolean(previewState)}
        fileName={previewState?.fileName ?? 'Resume.pdf'}
        previewUrl={previewState?.url ?? null}
        onDownload={
          previewState
            ? () =>
                void handleDownloadResume(
                  previewState.applicationId,
                  previewState.fileName
                )
            : undefined
        }
        onClose={handleClosePreview}
      />
    </div>
  );
}
