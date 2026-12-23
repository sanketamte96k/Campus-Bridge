import { describe, expect, it } from 'vitest';
import type { StudentInterview } from '../../types';
import {
  canStudentRequestReschedule,
  formatTimeRange,
  partitionStudentInterviews,
  validateAlternativeProposal,
  validateInterviewFeedback,
  validateScheduleInterview,
  validateStudentRescheduleRequest,
} from './interviewValidation';

const REFERENCE_NOW = new Date('2026-06-15T09:00:00+05:30');

function makeStudentInterview(
  id: string,
  status: StudentInterview['status']
): StudentInterview {
  return {
    id,
    applicationId: 'app-1',
    applicationStatus: 'INTERVIEW_SCHEDULED',
    jobId: 'job-1',
    jobTitle: 'Backend Engineer',
    company: 'Acme Corp',
    jobLocation: 'Pune',
    recruiterName: 'Recruiter One',
    recruiterEmail: 'recruiter@acme.test',
    roundNumber: 1,
    title: 'Technical Round 1',
    interviewDate: '2026-06-20',
    startTime: '10:00:00',
    endTime: '11:00:00',
    timezone: 'Asia/Kolkata',
    interviewMode: 'ONLINE',
    meetingUrl: 'https://meet.example.com/room-1',
    venue: null,
    interviewRound: 'TECHNICAL',
    instructions: null,
    status,
    responseReason: null,
    createdAt: '2026-06-15T08:00:00Z',
    respondedAt: null,
    completedAt: null,
    cancelledAt: null,
    rescheduleRequests: [],
    feedback: null,
  };
}

describe('interviewValidation', () => {
  it('accepts a valid online schedule request in the future', () => {
    const error = validateScheduleInterview(
      {
        title: 'Technical Round 1',
        interviewDate: '2026-06-16',
        startTime: '10:00',
        endTime: '11:00',
        timezone: 'Asia/Kolkata',
        interviewMode: 'ONLINE',
        meetingUrl: 'https://meet.google.com/abc-defg-hij',
        venue: null,
        interviewRound: 'TECHNICAL',
        instructions: 'Bring project notes',
      },
      REFERENCE_NOW
    );
    expect(error).toBeNull();
  });

  it('rejects past dates and end times before start time', () => {
    expect(
      validateScheduleInterview(
        {
          title: 'Tech Round',
          interviewDate: '2026-06-14',
          startTime: '10:00',
          endTime: '11:00',
          timezone: 'Asia/Kolkata',
          interviewMode: 'ONLINE',
          meetingUrl: 'https://meet.example.com/room',
          interviewRound: 'TECHNICAL',
        },
        REFERENCE_NOW
      )
    ).toContain('future');

    expect(
      validateScheduleInterview(
        {
          title: 'Tech Round',
          interviewDate: '2026-06-16',
          startTime: '11:00',
          endTime: '10:30',
          timezone: 'Asia/Kolkata',
          interviewMode: 'ONLINE',
          meetingUrl: 'https://meet.example.com/room',
          interviewRound: 'TECHNICAL',
        },
        REFERENCE_NOW
      )
    ).toContain('End time');
  });

  it('enforces meeting URL for ONLINE and venue for OFFLINE', () => {
    expect(
      validateScheduleInterview(
        {
          title: 'HR Round',
          interviewDate: '2026-06-16',
          startTime: '10:00',
          endTime: '11:00',
          timezone: 'Asia/Kolkata',
          interviewMode: 'ONLINE',
          meetingUrl: 'not-a-url',
          interviewRound: 'HR',
        },
        REFERENCE_NOW
      )
    ).toContain('meeting URL');

    expect(
      validateScheduleInterview(
        {
          title: 'Onsite Round',
          interviewDate: '2026-06-16',
          startTime: '10:00',
          endTime: '11:00',
          timezone: 'Asia/Kolkata',
          interviewMode: 'OFFLINE',
          venue: '   ',
          interviewRound: 'MANAGERIAL',
        },
        REFERENCE_NOW
      )
    ).toContain('Venue');
  });

  it('validates student emergency/postponement reason, category, and time window', () => {
    expect(
      validateStudentRescheduleRequest(
        {
          proposedDate: '2026-06-17',
          proposedStartTime: '14:00',
          proposedEndTime: '15:00',
          reasonCategory: 'EMERGENCY',
          reason: '',
        },
        'Asia/Kolkata',
        REFERENCE_NOW
      )
    ).toBe('Please explain why you are requesting a reschedule.');

    expect(
      validateStudentRescheduleRequest(
        {
          proposedDate: '2026-06-14',
          proposedStartTime: '14:00',
          proposedEndTime: '15:00',
          reasonCategory: 'MEDICAL',
          reason: 'Clinic visit',
        },
        'Asia/Kolkata',
        REFERENCE_NOW
      )
    ).toContain('future');

    expect(
      validateStudentRescheduleRequest(
        {
          proposedDate: '2026-06-17',
          proposedStartTime: '15:00',
          proposedEndTime: '14:00',
          reasonCategory: 'FAMILY',
          reason: 'Family event',
        },
        'Asia/Kolkata',
        REFERENCE_NOW
      )
    ).toContain('End time');

    expect(
      validateStudentRescheduleRequest(
        {
          proposedDate: '2026-06-17',
          proposedStartTime: '14:00',
          proposedEndTime: '15:00',
          reasonCategory: 'EXAM_COMMITMENT',
          reason: 'Exam conflict at 10 AM',
          additionalMessage: 'Available after 1 PM',
        },
        'Asia/Kolkata',
        REFERENCE_NOW
      )
    ).toBeNull();
  });

  it('allows postponement on confirmed upcoming interviews and prevents duplicate pending requests', () => {
    const confirmed = makeStudentInterview('int-conf', 'CONFIRMED');
    expect(canStudentRequestReschedule(confirmed)).toBe(true);

    const pendingReq = makeStudentInterview('int-pend', 'CONFIRMED');
    pendingReq.rescheduleRequests = [
      {
        id: 'req-1',
        interviewId: 'int-pend',
        originalDate: '2026-06-20',
        originalStartTime: '10:00:00',
        originalEndTime: '11:00:00',
        proposedDate: '2026-06-22',
        proposedStartTime: '14:00:00',
        proposedEndTime: '15:00:00',
        alternativeDate: null,
        alternativeStartTime: null,
        alternativeEndTime: null,
        reasonCategory: 'EMERGENCY',
        reason: 'Urgent travel',
        additionalMessage: null,
        status: 'PENDING',
        reviewerNote: null,
        createdAt: '2026-06-15T08:00:00Z',
        reviewedAt: null,
        finalConfirmedAt: null,
      },
    ];
    expect(canStudentRequestReschedule(pendingReq)).toBe(false);

    const completed = makeStudentInterview('int-done', 'COMPLETED');
    expect(canStudentRequestReschedule(completed)).toBe(false);

    expect(
      validateAlternativeProposal(
        {
          alternativeDate: '2026-06-14',
          alternativeStartTime: '10:00',
          alternativeEndTime: '11:00',
        },
        'Asia/Kolkata',
        REFERENCE_NOW
      )
    ).toContain('future');

    expect(
      validateAlternativeProposal(
        {
          alternativeDate: '2026-06-18',
          alternativeStartTime: '10:00',
          alternativeEndTime: '11:00',
          reviewerNote: 'Proposed morning slot',
        },
        'Asia/Kolkata',
        REFERENCE_NOW
      )
    ).toBeNull();
  });

  it('validates interview feedback ratings in range 1 to 5', () => {
    expect(
      validateInterviewFeedback({
        technicalRating: 6,
        communicationRating: 4,
        problemSolvingRating: 4,
        overallRating: 4,
        recommendation: 'SELECTED',
      })
    ).toContain('1 and 5');

    expect(
      validateInterviewFeedback({
        technicalRating: 5,
        communicationRating: 4,
        problemSolvingRating: 5,
        overallRating: 5,
        strengths: 'Strong Java skills',
        recommendation: 'FURTHER_ROUND',
      })
    ).toBeNull();
  });

  it('partitions student interviews into pending, upcoming, and previous', () => {
    const grouped = partitionStudentInterviews([
      makeStudentInterview('1', 'PENDING_RESPONSE'),
      makeStudentInterview('2', 'RESCHEDULE_REQUESTED'),
      makeStudentInterview('3', 'CONFIRMED'),
      makeStudentInterview('4', 'COMPLETED'),
      makeStudentInterview('5', 'DECLINED'),
      makeStudentInterview('6', 'CANCELLED'),
    ]);

    expect(grouped.pending.map((i) => i.id)).toEqual(['1', '2']);
    expect(grouped.upcoming.map((i) => i.id)).toEqual(['3']);
    expect(grouped.previous.map((i) => i.id)).toEqual(['4', '5', '6']);
    expect(formatTimeRange('10:00:00', '11:00:00')).toBe('10:00 – 11:00');
  });
});
