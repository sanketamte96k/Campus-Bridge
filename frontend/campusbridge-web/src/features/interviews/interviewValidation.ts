import type {
  InterviewFeedbackInput,
  InterviewMode,
  InterviewRecommendation,
  InterviewRound,
  InterviewStatus,
  ProposeAlternativeInput,
  RescheduleInterviewInput,
  RescheduleReasonCategory,
  RescheduleRequestStatus,
  ScheduleInterviewInput,
  StudentInterview,
  StudentRescheduleRequestInput,
} from '../../types';

export const DEFAULT_INTERVIEW_TIMEZONE = 'Asia/Kolkata';

export const RESCHEDULE_REASON_CATEGORY_LABELS: Record<
  RescheduleReasonCategory,
  string
> = {
  EMERGENCY: 'Emergency',
  MEDICAL: 'Medical reasons',
  FAMILY: 'Family emergency',
  EXAM_COMMITMENT: 'College examination or academic commitment',
  TECHNICAL_ISSUE: 'Technical or connectivity issue',
  OTHER: 'Other',
};

export const RESCHEDULE_STATUS_LABELS: Record<
  RescheduleRequestStatus,
  string
> = {
  PENDING: 'Pending review',
  APPROVED: 'Approved',
  REJECTED: 'Declined',
  ALTERNATIVE_PROPOSED: 'Alternative proposed',
};

export const INTERVIEW_ROUND_LABELS: Record<InterviewRound, string> = {
  TECHNICAL: 'Technical',
  HR: 'HR',
  CODING: 'Coding',
  MANAGERIAL: 'Managerial',
  OTHER: 'Other',
};

export const INTERVIEW_MODE_LABELS: Record<InterviewMode, string> = {
  ONLINE: 'Online',
  OFFLINE: 'Offline',
};

export const RECOMMENDATION_LABELS: Record<InterviewRecommendation, string> = {
  SELECTED: 'Select candidate',
  REJECTED: 'Reject candidate',
  FURTHER_ROUND: 'Proceed to further round',
};

function getDateAndTimeInZone(
  referenceNow: Date,
  timezone: string
): { date: string; time: string } {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || DEFAULT_INTERVIEW_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(referenceNow);
    const lookup = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const hour = lookup.hour === '24' ? '00' : lookup.hour;
    return {
      date: `${lookup.year}-${lookup.month}-${lookup.day}`,
      time: `${hour}:${lookup.minute}`,
    };
  } catch {
    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      date: `${referenceNow.getFullYear()}-${pad(referenceNow.getMonth() + 1)}-${pad(
        referenceNow.getDate()
      )}`,
      time: `${pad(referenceNow.getHours())}:${pad(referenceNow.getMinutes())}`,
    };
  }
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      parsed.hostname.length > 0
    );
  } catch {
    return false;
  }
}

export function normalizeTimeHHmm(value: string): string {
  return value.trim().slice(0, 5);
}

export function validateDateAndTimeSlot(
  interviewDate: string,
  startTime: string,
  endTime: string,
  timezone: string,
  referenceNow: Date = new Date()
): string | null {
  const dateTrimmed = interviewDate.trim();
  const startNorm = normalizeTimeHHmm(startTime);
  const endNorm = normalizeTimeHHmm(endTime);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateTrimmed)) {
    return 'Please select a valid interview date.';
  }
  if (!/^\d{2}:\d{2}$/.test(startNorm) || !/^\d{2}:\d{2}$/.test(endNorm)) {
    return 'Please enter valid start and end times.';
  }
  if (endNorm <= startNorm) {
    return 'End time must be after start time.';
  }

  const now = getDateAndTimeInZone(referenceNow, timezone);
  if (
    dateTrimmed < now.date ||
    (dateTrimmed === now.date && startNorm <= now.time)
  ) {
    return 'Interview date and start time must be in the future.';
  }

  return null;
}

export function validateScheduleInterview(
  input: ScheduleInterviewInput,
  referenceNow: Date = new Date()
): string | null {
  if (!input.title.trim()) {
    return 'Interview title is required.';
  }
  if (!input.timezone.trim()) {
    return 'Time zone is required.';
  }
  const slotError = validateDateAndTimeSlot(
    input.interviewDate,
    input.startTime,
    input.endTime,
    input.timezone,
    referenceNow
  );
  if (slotError) {
    return slotError;
  }

  if (input.interviewMode === 'ONLINE') {
    if (!input.meetingUrl || !isValidHttpUrl(input.meetingUrl)) {
      return 'A valid http/https meeting URL is required for online interviews.';
    }
  } else if (!input.venue || !input.venue.trim()) {
    return 'Venue address is required for offline interviews.';
  }

  return null;
}

export function validateRescheduleInterview(
  input: RescheduleInterviewInput,
  fallbackMode: InterviewMode,
  referenceNow: Date = new Date()
): string | null {
  if (!input.timezone.trim()) {
    return 'Time zone is required.';
  }
  const slotError = validateDateAndTimeSlot(
    input.interviewDate,
    input.startTime,
    input.endTime,
    input.timezone,
    referenceNow
  );
  if (slotError) {
    return slotError;
  }

  const mode = input.interviewMode ?? fallbackMode;
  if (mode === 'ONLINE') {
    if (!input.meetingUrl || !isValidHttpUrl(input.meetingUrl)) {
      return 'A valid http/https meeting URL is required for online interviews.';
    }
  } else if (!input.venue || !input.venue.trim()) {
    return 'Venue address is required for offline interviews.';
  }

  return null;
}

export function validateStudentRescheduleRequest(
  input: StudentRescheduleRequestInput,
  timezone: string,
  referenceNow: Date = new Date()
): string | null {
  if (!input.reasonCategory) {
    return 'Please select a reason category.';
  }
  const slotError = validateDateAndTimeSlot(
    input.proposedDate,
    input.proposedStartTime,
    input.proposedEndTime,
    timezone,
    referenceNow
  );
  if (slotError) {
    return slotError;
  }

  if (!input.reason.trim()) {
    return 'Please explain why you are requesting a reschedule.';
  }

  return null;
}

export function canStudentRequestReschedule(
  interview: StudentInterview
): boolean {
  if (
    interview.status !== 'PENDING_RESPONSE' &&
    interview.status !== 'CONFIRMED'
  ) {
    return false;
  }
  return !interview.rescheduleRequests.some(
    (req) => req.status === 'PENDING'
  );
}

export function validateAlternativeProposal(
  input: ProposeAlternativeInput,
  timezone: string,
  referenceNow: Date = new Date()
): string | null {
  return validateDateAndTimeSlot(
    input.alternativeDate,
    input.alternativeStartTime,
    input.alternativeEndTime,
    timezone,
    referenceNow
  );
}

export function validateInterviewFeedback(
  input: InterviewFeedbackInput
): string | null {
  const ratings = [
    input.technicalRating,
    input.communicationRating,
    input.problemSolvingRating,
    input.overallRating,
  ];
  for (const rating of ratings) {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return 'All ratings must be between 1 and 5.';
    }
  }
  if (!input.recommendation) {
    return 'Please select a final recommendation.';
  }
  return null;
}

export interface PartitionedStudentInterviews {
  pending: StudentInterview[];
  upcoming: StudentInterview[];
  previous: StudentInterview[];
}

export function partitionStudentInterviews(
  interviews: StudentInterview[]
): PartitionedStudentInterviews {
  const pendingStatuses: InterviewStatus[] = [
    'PENDING_RESPONSE',
    'RESCHEDULE_REQUESTED',
  ];
  const pending: StudentInterview[] = [];
  const upcoming: StudentInterview[] = [];
  const previous: StudentInterview[] = [];

  for (const interview of interviews) {
    if (pendingStatuses.includes(interview.status)) {
      pending.push(interview);
    } else if (interview.status === 'CONFIRMED') {
      upcoming.push(interview);
    } else {
      previous.push(interview);
    }
  }

  return { pending, upcoming, previous };
}

export function formatTimeRange(startTime: string, endTime: string): string {
  return `${normalizeTimeHHmm(startTime)} – ${normalizeTimeHHmm(endTime)}`;
}
