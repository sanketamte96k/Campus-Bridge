import { allowedRecruiterStatusButtons } from '../applications/transitions';
import { evaluateEligibility } from '../eligibility/evaluateEligibility';
import type {
  AppNotification,
  Applicant,
  ApplicationStatus,
  EligibilityResult,
  InterviewRescheduleRequestItem,
  InterviewStatus,
  RecruiterInterview,
} from '../../types';

const ACTIVE_INTERVIEW_STATUSES: ReadonlySet<InterviewStatus> = new Set([
  'PENDING_RESPONSE',
  'CONFIRMED',
  'RESCHEDULE_REQUESTED',
]);

export interface ApplicantInterviewSummary {
  chronologicalRounds: RecruiterInterview[];
  activeInterview: RecruiterInterview | null;
  currentInterview: RecruiterInterview | null;
  pendingRescheduleRequests: InterviewRescheduleRequestItem[];
  hasPendingReschedule: boolean;
  completedRoundsCount: number;
  canScheduleInterview: boolean;
  canScheduleNextRound: boolean;
  canReschedule: boolean;
  canCancelInterview: boolean;
  canCompleteInterview: boolean;
  canSubmitFeedback: boolean;
  canSelectCandidate: boolean;
  canRejectCandidate: boolean;
  canShortlistCandidate: boolean;
}

export function groupInterviewsByApplication(
  interviews: RecruiterInterview[]
): Record<string, RecruiterInterview[]> {
  const grouped: Record<string, RecruiterInterview[]> = {};
  for (const interview of interviews) {
    if (!grouped[interview.applicationId]) {
      grouped[interview.applicationId] = [];
    }
    grouped[interview.applicationId].push(interview);
  }

  for (const appId of Object.keys(grouped)) {
    grouped[appId].sort((a, b) => a.roundNumber - b.roundNumber);
  }

  return grouped;
}

export function deriveApplicantInterviewSummary(
  status: ApplicationStatus,
  interviews: RecruiterInterview[]
): ApplicantInterviewSummary {
  const chronologicalRounds = [...interviews].sort(
    (a, b) => a.roundNumber - b.roundNumber
  );

  const activeInterview =
    chronologicalRounds.find((item) =>
      ACTIVE_INTERVIEW_STATUSES.has(item.status)
    ) ?? null;

  const currentInterview =
    activeInterview ??
    (chronologicalRounds.length > 0
      ? chronologicalRounds[chronologicalRounds.length - 1]
      : null);

  const pendingRescheduleRequests = currentInterview
    ? currentInterview.rescheduleRequests.filter(
        (req) => req.status === 'PENDING'
      )
    : [];

  const completedRoundsCount = chronologicalRounds.filter(
    (item) => item.status === 'COMPLETED'
  ).length;

  const canScheduleInterview =
    (status === 'SHORTLISTED' || status === 'INTERVIEW_COMPLETED') &&
    activeInterview === null;

  const canScheduleNextRound =
    canScheduleInterview && completedRoundsCount > 0;

  const canReschedule = activeInterview !== null;
  const canCancelInterview = activeInterview !== null;
  const canCompleteInterview = activeInterview?.status === 'CONFIRMED';
  const canSubmitFeedback =
    currentInterview !== null &&
    currentInterview.status === 'COMPLETED' &&
    currentInterview.feedback === null;

  const manualButtons = allowedRecruiterStatusButtons(status);
  const canSelectCandidate = manualButtons.includes('SELECTED');
  const canRejectCandidate = manualButtons.includes('REJECTED');
  const canShortlistCandidate = manualButtons.includes('SHORTLISTED');

  return {
    chronologicalRounds,
    activeInterview,
    currentInterview,
    pendingRescheduleRequests,
    hasPendingReschedule: pendingRescheduleRequests.length > 0,
    completedRoundsCount,
    canScheduleInterview,
    canScheduleNextRound,
    canReschedule,
    canCancelInterview,
    canCompleteInterview,
    canSubmitFeedback,
    canSelectCandidate,
    canRejectCandidate,
    canShortlistCandidate,
  };
}

export function evaluateApplicantEligibility(
  applicant: Applicant,
  rules: Parameters<typeof evaluateEligibility>[1]
): EligibilityResult | null {
  if (!applicant.profile) {
    return null;
  }
  return evaluateEligibility(applicant.profile, rules);
}

export function getNotificationsForApplicant(
  notifications: AppNotification[],
  applicationId: string,
  interviews: RecruiterInterview[]
): AppNotification[] {
  const interviewIds = new Set(interviews.map((item) => item.id));
  return notifications.filter(
    (item) =>
      item.relatedApplicationId === applicationId ||
      (item.relatedInterviewId !== null &&
        interviewIds.has(item.relatedInterviewId))
  );
}

export function formatStudentResponseLabel(interview: RecruiterInterview): string {
  switch (interview.status) {
    case 'PENDING_RESPONSE':
      return 'Awaiting student response';
    case 'CONFIRMED':
      return 'Accepted by student';
    case 'RESCHEDULE_REQUESTED':
      return 'Reschedule requested by student';
    case 'DECLINED':
      return interview.responseReason
        ? `Declined by student (${interview.responseReason})`
        : 'Declined by student';
    case 'CANCELLED':
      return 'Cancelled by recruiter';
    case 'COMPLETED':
      return 'Interview completed';
    default:
      return interview.status;
  }
}
