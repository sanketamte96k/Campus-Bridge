import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthContext';
import {
  acceptInterview,
  approveRescheduleRequest,
  cancelInterview,
  completeInterview,
  declineInterview,
  getRecruiterInterviews,
  getStudentInterviews,
  proposeAlternativeSlot,
  rejectRescheduleRequest,
  requestInterviewReschedule,
  rescheduleInterview,
  scheduleInterview,
  submitInterviewFeedback,
  type RecruiterInterviewFilters,
} from '../../services/interviewService';
import type {
  InterviewFeedbackInput,
  ProposeAlternativeInput,
  RecruiterInterview,
  RescheduleInterviewInput,
  ScheduleInterviewInput,
  StudentInterview,
  StudentRescheduleRequestInput,
} from '../../types';

export function useRecruiterInterviews(filters?: RecruiterInterviewFilters) {
  const { user } = useAuth();

  return useQuery<RecruiterInterview[]>({
    queryKey: ['recruiter-interviews', filters ?? {}],
    queryFn: () => getRecruiterInterviews(filters),
    enabled: Boolean(user?.id && user.role === 'RECRUITER'),
    refetchInterval: 30_000,
  });
}

export function useScheduleInterview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      applicationId,
      payload,
    }: {
      applicationId: string;
      payload: ScheduleInterviewInput;
    }) => scheduleInterview(applicationId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recruiter-interviews'] });
      void queryClient.invalidateQueries({ queryKey: ['job-applicants'] });
      void queryClient.invalidateQueries({ queryKey: ['recruiter-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useRescheduleInterview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      interviewId,
      payload,
    }: {
      interviewId: string;
      payload: RescheduleInterviewInput;
    }) => rescheduleInterview(interviewId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recruiter-interviews'] });
      void queryClient.invalidateQueries({ queryKey: ['job-applicants'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useCancelInterview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      interviewId,
      reason,
    }: {
      interviewId: string;
      reason: string;
    }) => cancelInterview(interviewId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recruiter-interviews'] });
      void queryClient.invalidateQueries({ queryKey: ['job-applicants'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useCompleteInterview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (interviewId: string) => completeInterview(interviewId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recruiter-interviews'] });
      void queryClient.invalidateQueries({ queryKey: ['job-applicants'] });
      void queryClient.invalidateQueries({ queryKey: ['recruiter-stats'] });
    },
  });
}

export function useSubmitInterviewFeedback() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      interviewId,
      payload,
    }: {
      interviewId: string;
      payload: InterviewFeedbackInput;
    }) => submitInterviewFeedback(interviewId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recruiter-interviews'] });
      void queryClient.invalidateQueries({ queryKey: ['job-applicants'] });
      void queryClient.invalidateQueries({ queryKey: ['recruiter-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useApproveRescheduleRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      interviewId,
      requestId,
      reviewerNote,
    }: {
      interviewId: string;
      requestId: string;
      reviewerNote?: string;
    }) => approveRescheduleRequest(interviewId, requestId, reviewerNote),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recruiter-interviews'] });
      void queryClient.invalidateQueries({ queryKey: ['job-applicants'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useRejectRescheduleRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      interviewId,
      requestId,
      reviewerNote,
    }: {
      interviewId: string;
      requestId: string;
      reviewerNote?: string;
    }) => rejectRescheduleRequest(interviewId, requestId, reviewerNote),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recruiter-interviews'] });
      void queryClient.invalidateQueries({ queryKey: ['job-applicants'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useProposeAlternativeSlot() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      interviewId,
      requestId,
      payload,
    }: {
      interviewId: string;
      requestId: string;
      payload: ProposeAlternativeInput;
    }) => proposeAlternativeSlot(interviewId, requestId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recruiter-interviews'] });
      void queryClient.invalidateQueries({ queryKey: ['job-applicants'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useStudentInterviews() {
  const { user } = useAuth();

  return useQuery<StudentInterview[]>({
    queryKey: ['student-interviews'],
    queryFn: () => getStudentInterviews(),
    enabled: Boolean(user?.id && user.role === 'STUDENT'),
  });
}

export function useAcceptInterview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (interviewId: string) => acceptInterview(interviewId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['student-interviews'] });
      void queryClient.invalidateQueries({ queryKey: ['applications'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useDeclineInterview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      interviewId,
      reason,
    }: {
      interviewId: string;
      reason: string;
    }) => declineInterview(interviewId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['student-interviews'] });
      void queryClient.invalidateQueries({ queryKey: ['applications'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useRequestInterviewReschedule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      interviewId,
      payload,
    }: {
      interviewId: string;
      payload: StudentRescheduleRequestInput;
    }) => requestInterviewReschedule(interviewId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['student-interviews'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}
