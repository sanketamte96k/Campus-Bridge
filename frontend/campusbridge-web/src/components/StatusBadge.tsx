import type { ReactElement } from 'react';
import type { ApplicationStatus, InterviewStatus } from '../types';

interface StatusBadgeProps {
  status: ApplicationStatus;
  className?: string;
}

interface InterviewStatusBadgeProps {
  status: InterviewStatus;
  className?: string;
}

function getStatusBadgeClasses(status: ApplicationStatus): string {
  switch (status) {
    case 'APPLIED':
      return 'border border-blue-200 bg-blue-50 text-blue-700';
    case 'SHORTLISTED':
      return 'border border-amber-200 bg-amber-50 text-amber-700';
    case 'INTERVIEW_SCHEDULED':
      return 'border border-indigo-200 bg-indigo-50 text-indigo-700';
    case 'INTERVIEW_CONFIRMED':
      return 'border border-teal-200 bg-teal-50 text-teal-700';
    case 'INTERVIEW_COMPLETED':
      return 'border border-purple-200 bg-purple-50 text-purple-700';
    case 'SELECTED':
      return 'border border-emerald-200 bg-emerald-50 text-emerald-700';
    case 'REJECTED':
      return 'border border-alert/20 bg-alert/10 text-alert';
    case 'WITHDRAWN':
      return 'border border-gray-200 bg-gray-100 text-gray-700';
    default:
      return 'border border-line bg-paper text-ink';
  }
}

function getStatusLabel(status: ApplicationStatus): string {
  switch (status) {
    case 'APPLIED':
      return 'Applied';
    case 'SHORTLISTED':
      return 'Shortlisted';
    case 'INTERVIEW_SCHEDULED':
      return 'Interview scheduled';
    case 'INTERVIEW_CONFIRMED':
      return 'Interview confirmed';
    case 'INTERVIEW_COMPLETED':
      return 'Interview completed';
    case 'SELECTED':
      return 'Selected';
    case 'REJECTED':
      return 'Rejected';
    case 'WITHDRAWN':
      return 'Withdrawn';
    default:
      return status;
  }
}

function getInterviewStatusClasses(status: InterviewStatus): string {
  switch (status) {
    case 'PENDING_RESPONSE':
      return 'border border-amber-200 bg-amber-50 text-amber-700';
    case 'CONFIRMED':
      return 'border border-teal-200 bg-teal-50 text-teal-700';
    case 'RESCHEDULE_REQUESTED':
      return 'border border-indigo-200 bg-indigo-50 text-indigo-700';
    case 'COMPLETED':
      return 'border border-emerald-200 bg-emerald-50 text-emerald-700';
    case 'DECLINED':
      return 'border border-alert/20 bg-alert/10 text-alert';
    case 'CANCELLED':
      return 'border border-gray-200 bg-gray-100 text-gray-700';
    default:
      return 'border border-line bg-paper text-ink';
  }
}

function getInterviewStatusLabel(status: InterviewStatus): string {
  switch (status) {
    case 'PENDING_RESPONSE':
      return 'Pending response';
    case 'CONFIRMED':
      return 'Confirmed';
    case 'RESCHEDULE_REQUESTED':
      return 'Reschedule requested';
    case 'COMPLETED':
      return 'Completed';
    case 'DECLINED':
      return 'Declined';
    case 'CANCELLED':
      return 'Cancelled';
    default:
      return status;
  }
}

export function StatusBadge({
  status,
  className = '',
}: StatusBadgeProps): ReactElement {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${getStatusBadgeClasses(
        status
      )} ${className}`}
    >
      {getStatusLabel(status)}
    </span>
  );
}

export function InterviewStatusBadge({
  status,
  className = '',
}: InterviewStatusBadgeProps): ReactElement {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${getInterviewStatusClasses(
        status
      )} ${className}`}
    >
      {getInterviewStatusLabel(status)}
    </span>
  );
}
