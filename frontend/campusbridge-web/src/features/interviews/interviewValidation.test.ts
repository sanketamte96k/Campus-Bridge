import { describe, expect, it } from 'vitest';
import type { StudentInterview } from '../../types';
import {
  formatTimeRange,
  partitionStudentInterviews,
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

  it('validates student reschedule request reason and time window', () => {
    expect(
      validateStudentRescheduleRequest(
        {
          proposedDate: '2026-06-17',
          proposedStartTime: '14:00',
          proposedEndTime: '15:00',
          reason: '',
        },
        'Asia/Kolkata',
        REFERENCE_NOW
      )
    ).toBe('Please explain why you are requesting a reschedule.');

    expect(
      validateStudentRescheduleRequest(
        {
          proposedDate: '2026-06-17',
          proposedStartTime: '14:00',
          proposedEndTime: '15:00',
          reason: 'Exam conflict at 10 AM',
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
