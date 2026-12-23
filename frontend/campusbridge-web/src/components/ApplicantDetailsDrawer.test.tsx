import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ApplicantDetailsDrawer } from './ApplicantDetailsDrawer';
import type { Applicant, EligibilityRule, RecruiterInterview } from '../types';

const JOB_RULES: EligibilityRule = {
  allowedBranches: ['CS', 'IT'],
  minCgpa: 7.5,
  maxBacklogs: 0,
  requiredSkills: ['Java', 'Spring Boot'],
};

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
      cgpa: 8.6,
      activeBacklogs: 0,
      skills: ['Java', 'Spring Boot'],
    },
    resume: {
      id: 'res-1',
      fileName: 'aarav-cv.pdf',
      contentType: 'application/pdf',
      fileSize: 102400,
      uploadedAt: '2026-06-19T08:30:00Z',
    },
    ...overrides,
  };
}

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
    interviewDate: '2026-07-05',
    startTime: '10:00:00',
    endTime: '11:00:00',
    timezone: 'Asia/Kolkata',
    interviewMode: 'ONLINE',
    meetingUrl: 'https://meet.example.com/tech-1',
    venue: null,
    interviewRound: 'TECHNICAL',
    instructions: 'Keep IDE ready',
    status: 'PENDING_RESPONSE',
    responseReason: null,
    createdAt: '2026-06-25T09:00:00Z',
    respondedAt: null,
    completedAt: null,
    cancelledAt: null,
    rescheduleRequests: [],
    feedback: null,
    ...overrides,
  };
}

const noopAsync = vi.fn(async () => undefined);
const noop = vi.fn();

function renderDrawer(
  props: Partial<Parameters<typeof ApplicantDetailsDrawer>[0]> = {}
): string {
  return renderToStaticMarkup(
    <ApplicantDetailsDrawer
      applicant={makeApplicant()}
      jobTitle="Backend Engineer"
      jobRules={JOB_RULES}
      interviews={[]}
      notifications={[]}
      isLoadingInterviews={false}
      resumeBusy={false}
      statusBusy={false}
      interviewBusy={false}
      onClose={noop}
      onMarkNotificationRead={noop}
      onViewResume={noopAsync}
      onDownloadResume={noopAsync}
      onUpdateStatus={noop}
      onOpenScheduleModal={noop}
      onOpenRescheduleModal={noop}
      onCancelInterview={noopAsync}
      onCompleteInterview={noopAsync}
      onOpenFeedbackModal={noop}
      onApproveReschedule={noopAsync}
      onRejectReschedule={noopAsync}
      {...props}
    />
  );
}

describe('ApplicantDetailsDrawer rendering', () => {
  it('renders student overview, skills, and eligibility checks', () => {
    const html = renderDrawer({ initialTab: 'overview' });
    expect(html).toContain('Aarav Sharma');
    expect(html).toContain('aarav@campus.edu');
    expect(html).toContain('Spring Boot');
    expect(html).toContain('Meets all criteria');
  });

  it('renders available resume and missing resume states', () => {
    const withResume = renderDrawer({ initialTab: 'resume' });
    expect(withResume).toContain('aarav-cv.pdf');
    expect(withResume).toContain('View Resume');
    expect(withResume).toContain('Download Resume');

    const missingResume = renderDrawer({
      initialTab: 'resume',
      applicant: makeApplicant({ resume: null }),
    });
    expect(missingResume).toContain('No resume uploaded');
    expect(missingResume).not.toContain('View Resume');
  });

  it('renders interview management actions for unscheduled, pending, confirmed, and reschedule request states', () => {
    const unscheduled = renderDrawer({ initialTab: 'interviews', interviews: [] });
    expect(unscheduled).toContain('No interview scheduled yet');
    expect(unscheduled).toContain('Schedule Interview');

    const pending = renderDrawer({
      initialTab: 'interviews',
      interviews: [makeInterview({ status: 'PENDING_RESPONSE' })],
    });
    expect(pending).toContain('Reschedule');
    expect(pending).toContain('Cancel');
    expect(pending).not.toContain('Mark Interview Completed');

    const confirmed = renderDrawer({
      initialTab: 'interviews',
      interviews: [makeInterview({ status: 'CONFIRMED' })],
    });
    expect(confirmed).toContain('Mark Interview Completed');

    const rescheduleReq = renderDrawer({
      initialTab: 'interviews',
      interviews: [
        makeInterview({
          status: 'RESCHEDULE_REQUESTED',
          rescheduleRequests: [
            {
              id: 'req-1',
              interviewId: 'int-1',
              originalDate: '2026-07-05',
              originalStartTime: '10:00:00',
              originalEndTime: '11:00:00',
              proposedDate: '2026-07-07',
              proposedStartTime: '14:00:00',
              proposedEndTime: '15:00:00',
              alternativeDate: null,
              alternativeStartTime: null,
              alternativeEndTime: null,
              reasonCategory: 'MEDICAL',
              reason: 'Lab exam clash',
              additionalMessage: 'Available all afternoon.',
              status: 'PENDING',
              reviewerNote: null,
              createdAt: '2026-06-26T08:00:00Z',
              reviewedAt: null,
              finalConfirmedAt: null,
            },
          ],
        }),
      ],
    });
    expect(rescheduleReq).toContain('Pending reschedule alert');
    expect(rescheduleReq).toContain('Medical reasons');
    expect(rescheduleReq).toContain('Original interview date/time');
    expect(rescheduleReq).toContain('Approve proposed time');
    expect(rescheduleReq).toContain('Propose alternative time');
    expect(rescheduleReq).toContain('Reject request');
  });

  it('renders multi-round chronological history and feedback without hiding earlier rounds', () => {
    const round1 = makeInterview({
      id: 'int-1',
      roundNumber: 1,
      title: 'Technical Screening',
      status: 'COMPLETED',
      completedAt: '2026-06-28T11:00:00Z',
      feedback: {
        id: 'fb-1',
        interviewId: 'int-1',
        technicalRating: 5,
        communicationRating: 4,
        problemSolvingRating: 5,
        overallRating: 5,
        strengths: 'Strong OOP design',
        improvementAreas: 'More edge-case tests',
        interviewerNotes: 'Recruiter-only calibration note',
        recommendation: 'FURTHER_ROUND',
        createdAt: '2026-06-28T12:00:00Z',
        updatedAt: '2026-06-28T12:00:00Z',
      },
    });
    const round2 = makeInterview({
      id: 'int-2',
      roundNumber: 2,
      title: 'Final Managerial Round',
      interviewRound: 'MANAGERIAL',
      status: 'COMPLETED',
      completedAt: '2026-07-01T11:00:00Z',
      feedback: null,
    });

    const historyHtml = renderDrawer({
      initialTab: 'history',
      applicant: makeApplicant({
        application: {
          id: 'app-1',
          jobId: 'job-1',
          userId: 'stu-1',
          status: 'INTERVIEW_COMPLETED',
          appliedAt: '2026-06-20T09:00:00Z',
        },
      }),
      interviews: [round1, round2],
    });

    expect(historyHtml).toContain('Round 1');
    expect(historyHtml).toContain('Technical Screening');
    expect(historyHtml).toContain('Round 2');
    expect(historyHtml).toContain('Final Managerial Round');
    expect(historyHtml).toContain('Proceed to further round');
    expect(historyHtml).toContain('Submit Feedback');

    const interviewFeedbackHtml = renderDrawer({
      initialTab: 'interviews',
      interviews: [round1],
    });
    expect(interviewFeedbackHtml).toContain('Strong OOP design');
    expect(interviewFeedbackHtml).toContain('Recruiter-only calibration note');
  });

  it('controls final decision action visibility based on interview completion', () => {
    const beforeCompletion = renderDrawer({
      initialTab: 'decision',
      applicant: makeApplicant({
        application: {
          id: 'app-1',
          jobId: 'job-1',
          userId: 'stu-1',
          status: 'SHORTLISTED',
          appliedAt: '2026-06-20T09:00:00Z',
        },
      }),
      interviews: [],
    });
    expect(beforeCompletion).toContain(
      'Final selection is locked until at least one interview round has been marked as completed.'
    );

    const afterCompletion = renderDrawer({
      initialTab: 'decision',
      applicant: makeApplicant({
        application: {
          id: 'app-1',
          jobId: 'job-1',
          userId: 'stu-1',
          status: 'INTERVIEW_COMPLETED',
          appliedAt: '2026-06-20T09:00:00Z',
        },
      }),
      interviews: [makeInterview({ status: 'COMPLETED' })],
    });
    expect(afterCompletion).not.toContain('Final selection is locked');
    expect(afterCompletion).toContain('Select candidate');
    expect(afterCompletion).toContain('Schedule next round');
    expect(afterCompletion).toContain('Reject candidate');
  });
});
