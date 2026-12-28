import { describe, expect, it } from 'vitest';
import type {
  AppNotification,
  Applicant,
  RecruiterInterview,
} from '../../types';
import {
  deriveApplicantInterviewSummary,
  evaluateApplicantEligibility,
  formatStudentResponseLabel,
  getNotificationsForApplicant,
  groupInterviewsByApplication,
} from './applicantDetailsHelpers';

function makeInterview(
  overrides: Partial<RecruiterInterview> = {}
): RecruiterInterview {
  return {
    id: 'int-1',
    applicationId: 'app-1',
    applicationStatus: 'INTERVIEW_SCHEDULED',
    jobId: 'job-1',
    jobTitle: 'Backend Engineer',
    company: 'Acme Corp',
    studentId: 'stu-1',
    studentName: 'Aarav Sharma',
    studentEmail: 'aarav@campus.edu',
    studentProfile: null,
    studentResume: null,
    roundNumber: 1,
    title: 'Technical Round 1',
    interviewDate: '2026-07-01',
    startTime: '10:00:00',
    endTime: '11:00:00',
    timezone: 'Asia/Kolkata',
    interviewMode: 'ONLINE',
    meetingUrl: 'https://meet.example.com/r1',
    venue: null,
    interviewRound: 'TECHNICAL',
    instructions: 'Bring project architecture notes',
    status: 'PENDING_RESPONSE',
    responseReason: null,
    createdAt: '2026-06-25T10:00:00Z',
    respondedAt: null,
    completedAt: null,
    cancelledAt: null,
    rescheduleRequests: [],
    feedback: null,
    ...overrides,
  };
}

function makeApplicant(overrides: Partial<Applicant> = {}): Applicant {
  return {
    application: {
      id: 'app-1',
      jobId: 'job-1',
      userId: 'stu-1',
      status: 'SHORTLISTED',
      appliedAt: '2026-06-20T09:00:00Z',
      decisionAt: null,
    },
    name: 'Aarav Sharma',
    email: 'aarav@campus.edu',
    profile: {
      branch: 'CS',
      cgpa: 8.5,
      activeBacklogs: 0,
      skills: ['Java', 'Spring Boot'],
    },
    resume: {
      id: 'res-1',
      fileName: 'aarav-resume.pdf',
      contentType: 'application/pdf',
      fileSize: 204800,
      uploadedAt: '2026-06-19T12:00:00Z',
    },
    ...overrides,
  };
}

describe('applicantDetailsHelpers', () => {
  it('handles interview not yet scheduled for APPLIED and SHORTLISTED states', () => {
    const applied = deriveApplicantInterviewSummary('APPLIED', []);
    expect(applied.currentInterview).toBeNull();
    expect(applied.canShortlistCandidate).toBe(true);
    expect(applied.canScheduleInterview).toBe(false);
    expect(applied.canSelectCandidate).toBe(false);
    expect(applied.canRejectCandidate).toBe(true);

    const shortlisted = deriveApplicantInterviewSummary('SHORTLISTED', []);
    expect(shortlisted.canShortlistCandidate).toBe(false);
    expect(shortlisted.canScheduleInterview).toBe(true);
    expect(shortlisted.canScheduleNextRound).toBe(false);
    expect(shortlisted.canSelectCandidate).toBe(false);
  });

  it('handles PENDING_RESPONSE interview without allowing completion or direct selection', () => {
    const pending = makeInterview({ status: 'PENDING_RESPONSE' });
    const summary = deriveApplicantInterviewSummary('INTERVIEW_SCHEDULED', [
      pending,
    ]);

    expect(summary.activeInterview?.id).toBe('int-1');
    expect(summary.canScheduleInterview).toBe(false);
    expect(summary.canReschedule).toBe(true);
    expect(summary.canCancelInterview).toBe(true);
    expect(summary.canCompleteInterview).toBe(false);
    expect(summary.canSubmitFeedback).toBe(false);
    expect(summary.canSelectCandidate).toBe(false);
    expect(formatStudentResponseLabel(pending)).toBe(
      'Awaiting student response'
    );
  });

  it('allows completion only when interview status is CONFIRMED', () => {
    const confirmed = makeInterview({
      status: 'CONFIRMED',
      applicationStatus: 'INTERVIEW_CONFIRMED',
    });
    const summary = deriveApplicantInterviewSummary('INTERVIEW_CONFIRMED', [
      confirmed,
    ]);

    expect(summary.canCompleteInterview).toBe(true);
    expect(summary.canReschedule).toBe(true);
    expect(summary.canCancelInterview).toBe(true);
    expect(summary.canSelectCandidate).toBe(false);
    expect(formatStudentResponseLabel(confirmed)).toBe('Accepted by student');
  });

  it('surfaces pending reschedule requests accurately', () => {
    const rescheduled = makeInterview({
      status: 'RESCHEDULE_REQUESTED',
      rescheduleRequests: [
        {
          id: 'req-1',
          interviewId: 'int-1',
          originalDate: '2026-07-01',
          originalStartTime: '10:00:00',
          originalEndTime: '11:00:00',
          proposedDate: '2026-07-03',
          proposedStartTime: '14:00:00',
          proposedEndTime: '15:00:00',
          alternativeDate: null,
          alternativeStartTime: null,
          alternativeEndTime: null,
          reasonCategory: 'EXAM_COMMITMENT',
          reason: 'University exam clash',
          additionalMessage: null,
          status: 'PENDING',
          reviewerNote: null,
          createdAt: '2026-06-26T09:00:00Z',
          reviewedAt: null,
          finalConfirmedAt: null,
        },
      ],
    });
    const summary = deriveApplicantInterviewSummary('INTERVIEW_SCHEDULED', [
      rescheduled,
    ]);

    expect(summary.hasPendingReschedule).toBe(true);
    expect(summary.pendingRescheduleRequests).toHaveLength(1);
    expect(summary.canCompleteInterview).toBe(false);
    expect(summary.canReschedule).toBe(true);
    expect(formatStudentResponseLabel(rescheduled)).toBe(
      'Reschedule requested by student'
    );
  });

  it('handles completed interview, feedback submission, and final decisions across multiple rounds', () => {
    const round1 = makeInterview({
      id: 'int-1',
      roundNumber: 1,
      status: 'COMPLETED',
      completedAt: '2026-06-28T11:00:00Z',
      feedback: {
        id: 'fb-1',
        interviewId: 'int-1',
        technicalRating: 5,
        communicationRating: 4,
        problemSolvingRating: 4,
        overallRating: 4,
        strengths: 'Clean Java code',
        improvementAreas: 'SQL indexing depth',
        interviewerNotes: 'Private calibration: proceed to coding round.',
        recommendation: 'FURTHER_ROUND',
        createdAt: '2026-06-28T12:00:00Z',
        updatedAt: '2026-06-28T12:00:00Z',
      },
    });
    const round2CompletedWithoutFeedback = makeInterview({
      id: 'int-2',
      roundNumber: 2,
      title: 'Coding Round 2',
      interviewRound: 'CODING',
      status: 'COMPLETED',
      completedAt: '2026-07-02T11:00:00Z',
      feedback: null,
    });

    const grouped = groupInterviewsByApplication([
      round2CompletedWithoutFeedback,
      round1,
    ]);
    expect(grouped['app-1'].map((i) => i.roundNumber)).toEqual([1, 2]);

    const summary = deriveApplicantInterviewSummary(
      'INTERVIEW_COMPLETED',
      grouped['app-1']
    );
    expect(summary.chronologicalRounds).toHaveLength(2);
    expect(summary.currentInterview?.id).toBe('int-2');
    expect(summary.completedRoundsCount).toBe(2);
    expect(summary.canSubmitFeedback).toBe(true);
    expect(summary.canScheduleNextRound).toBe(true);
    expect(summary.canSelectCandidate).toBe(true);
    expect(summary.canRejectCandidate).toBe(true);

    const terminal = deriveApplicantInterviewSummary(
      'SELECTED',
      grouped['app-1']
    );
    expect(terminal.canSelectCandidate).toBe(false);
    expect(terminal.canRejectCandidate).toBe(false);
    expect(terminal.canScheduleNextRound).toBe(false);
  });

  it('evaluates eligibility and filters notifications per applicant', () => {
    const applicant = makeApplicant();
    const eligibility = evaluateApplicantEligibility(applicant, {
      allowedBranches: ['CS', 'IT'],
      minCgpa: 7.5,
      maxBacklogs: 0,
      requiredSkills: ['Java'],
    });
    expect(eligibility?.eligible).toBe(true);

    const noProfileApplicant = makeApplicant({ profile: null, resume: null });
    expect(
      evaluateApplicantEligibility(noProfileApplicant, {
        allowedBranches: ['CS'],
        minCgpa: 7.0,
        maxBacklogs: 0,
        requiredSkills: [],
      })
    ).toBeNull();

    const notifications: AppNotification[] = [
      {
        id: 'n-1',
        type: 'INTERVIEW_ACCEPTED',
        title: 'Accepted',
        message: 'Student accepted round 1',
        relatedApplicationId: null,
        relatedInterviewId: 'int-1',
        read: false,
        createdAt: '2026-06-26T10:00:00Z',
      },
      {
        id: 'n-2',
        type: 'INTERVIEW_DECLINED',
        title: 'Other candidate',
        message: 'Unrelated',
        relatedApplicationId: 'app-other',
        relatedInterviewId: 'int-other',
        read: false,
        createdAt: '2026-06-26T11:00:00Z',
      },
    ];
    const matched = getNotificationsForApplicant(notifications, 'app-1', [
      makeInterview({ id: 'int-1' }),
    ]);
    expect(matched.map((n) => n.id)).toEqual(['n-1']);
  });
});
