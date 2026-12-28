import apiClient from './apiClient';
import type {
  InterviewFeedbackInput,
  InterviewStatus,
  ProposeAlternativeInput,
  RecruiterInterview,
  RescheduleInterviewInput,
  ScheduleInterviewInput,
  StudentInterview,
  StudentRescheduleRequestInput,
} from '../types';

export interface RecruiterInterviewFilters {
  date?: string;
  jobId?: string;
  student?: string;
  status?: InterviewStatus | '';
}

export async function scheduleInterview(
  applicationId: string,
  payload: ScheduleInterviewInput
): Promise<RecruiterInterview> {
  const res = await apiClient.post<RecruiterInterview>(
    `/api/recruiter/applications/${encodeURIComponent(applicationId)}/interviews`,
    payload
  );
  return res.data;
}

export async function getRecruiterInterviews(
  filters?: RecruiterInterviewFilters
): Promise<RecruiterInterview[]> {
  const params: Record<string, string> = {};
  if (filters?.date) {
    params.date = filters.date;
  }
  if (filters?.jobId) {
    params.jobId = filters.jobId;
  }
  if (filters?.student?.trim()) {
    params.student = filters.student.trim();
  }
  if (filters?.status) {
    params.status = filters.status;
  }

  const res = await apiClient.get<RecruiterInterview[]>(
    '/api/recruiter/interviews',
    { params }
  );
  return res.data;
}

export async function getRecruiterInterview(
  interviewId: string
): Promise<RecruiterInterview> {
  const res = await apiClient.get<RecruiterInterview>(
    `/api/recruiter/interviews/${encodeURIComponent(interviewId)}`
  );
  return res.data;
}

export async function rescheduleInterview(
  interviewId: string,
  payload: RescheduleInterviewInput
): Promise<RecruiterInterview> {
  const res = await apiClient.put<RecruiterInterview>(
    `/api/recruiter/interviews/${encodeURIComponent(interviewId)}/reschedule`,
    payload
  );
  return res.data;
}

export async function cancelInterview(
  interviewId: string,
  reason: string
): Promise<RecruiterInterview> {
  const res = await apiClient.post<RecruiterInterview>(
    `/api/recruiter/interviews/${encodeURIComponent(interviewId)}/cancel`,
    { reason }
  );
  return res.data;
}

export async function completeInterview(
  interviewId: string
): Promise<RecruiterInterview> {
  const res = await apiClient.post<RecruiterInterview>(
    `/api/recruiter/interviews/${encodeURIComponent(interviewId)}/complete`
  );
  return res.data;
}

export async function submitInterviewFeedback(
  interviewId: string,
  payload: InterviewFeedbackInput
): Promise<RecruiterInterview> {
  const res = await apiClient.post<RecruiterInterview>(
    `/api/recruiter/interviews/${encodeURIComponent(interviewId)}/feedback`,
    payload
  );
  return res.data;
}

export async function approveRescheduleRequest(
  interviewId: string,
  requestId: string,
  reviewerNote?: string
): Promise<RecruiterInterview> {
  const res = await apiClient.post<RecruiterInterview>(
    `/api/recruiter/interviews/${encodeURIComponent(
      interviewId
    )}/reschedule-requests/${encodeURIComponent(requestId)}/approve`,
    { reviewerNote: reviewerNote || null }
  );
  return res.data;
}

export async function rejectRescheduleRequest(
  interviewId: string,
  requestId: string,
  reviewerNote?: string
): Promise<RecruiterInterview> {
  const res = await apiClient.post<RecruiterInterview>(
    `/api/recruiter/interviews/${encodeURIComponent(
      interviewId
    )}/reschedule-requests/${encodeURIComponent(requestId)}/reject`,
    { reviewerNote: reviewerNote || null }
  );
  return res.data;
}

export async function proposeAlternativeSlot(
  interviewId: string,
  requestId: string,
  payload: ProposeAlternativeInput
): Promise<RecruiterInterview> {
  const res = await apiClient.post<RecruiterInterview>(
    `/api/recruiter/interviews/${encodeURIComponent(
      interviewId
    )}/reschedule-requests/${encodeURIComponent(requestId)}/propose-alternative`,
    payload
  );
  return res.data;
}

export async function getStudentInterviews(): Promise<StudentInterview[]> {
  const res = await apiClient.get<StudentInterview[]>('/api/student/interviews');
  return res.data;
}

export async function getStudentInterview(
  interviewId: string
): Promise<StudentInterview> {
  const res = await apiClient.get<StudentInterview>(
    `/api/student/interviews/${encodeURIComponent(interviewId)}`
  );
  return res.data;
}

export async function acceptInterview(
  interviewId: string
): Promise<StudentInterview> {
  const res = await apiClient.post<StudentInterview>(
    `/api/student/interviews/${encodeURIComponent(interviewId)}/accept`
  );
  return res.data;
}

export async function declineInterview(
  interviewId: string,
  reason: string
): Promise<StudentInterview> {
  const res = await apiClient.post<StudentInterview>(
    `/api/student/interviews/${encodeURIComponent(interviewId)}/decline`,
    { reason }
  );
  return res.data;
}

export async function requestInterviewReschedule(
  interviewId: string,
  payload: StudentRescheduleRequestInput
): Promise<StudentInterview> {
  const res = await apiClient.post<StudentInterview>(
    `/api/student/interviews/${encodeURIComponent(
      interviewId
    )}/reschedule-request`,
    payload
  );
  return res.data;
}
