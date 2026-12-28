import type { ApplicationStatus } from '../../types';

const TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  APPLIED: ['SHORTLISTED', 'REJECTED'],
  SHORTLISTED: ['INTERVIEW_SCHEDULED', 'REJECTED'],
  INTERVIEW_SCHEDULED: ['INTERVIEW_CONFIRMED', 'SHORTLISTED', 'REJECTED'],
  INTERVIEW_CONFIRMED: [
    'INTERVIEW_COMPLETED',
    'INTERVIEW_SCHEDULED',
    'SHORTLISTED',
    'REJECTED',
  ],
  INTERVIEW_COMPLETED: ['SELECTED', 'REJECTED', 'INTERVIEW_SCHEDULED'],
  SELECTED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

const MANUAL_RECRUITER_BUTTONS: Record<ApplicationStatus, ApplicationStatus[]> =
  {
    APPLIED: ['SHORTLISTED', 'REJECTED'],
    SHORTLISTED: ['REJECTED'],
    INTERVIEW_SCHEDULED: ['REJECTED'],
    INTERVIEW_CONFIRMED: ['REJECTED'],
    INTERVIEW_COMPLETED: ['SELECTED', 'REJECTED'],
    SELECTED: [],
    REJECTED: [],
    WITHDRAWN: [],
  };

export function allowedTransitions(
  status: ApplicationStatus
): ApplicationStatus[] {
  return TRANSITIONS[status] ?? [];
}

export function allowedRecruiterStatusButtons(
  status: ApplicationStatus
): ApplicationStatus[] {
  return MANUAL_RECRUITER_BUTTONS[status] ?? [];
}

export function canScheduleInterviewForApplication(
  status: ApplicationStatus
): boolean {
  return status === 'SHORTLISTED' || status === 'INTERVIEW_COMPLETED';
}

export function canTransition(
  from: ApplicationStatus,
  to: ApplicationStatus
): boolean {
  return allowedTransitions(from).includes(to);
}
