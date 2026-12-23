import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getMock, postMock, putMock, patchMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
  postMock: vi.fn(),
  putMock: vi.fn(),
  patchMock: vi.fn(),
}));

vi.mock('./apiClient', () => ({
  default: {
    get: getMock,
    post: postMock,
    put: putMock,
    patch: patchMock,
  },
}));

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
} from './interviewService';
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from './notificationService';

describe('interviewService and notificationService', () => {
  beforeEach(() => {
    getMock.mockReset();
    postMock.mockReset();
    putMock.mockReset();
    patchMock.mockReset();
  });

  it('calls recruiter interview endpoints with expected paths and payloads', async () => {
    postMock.mockResolvedValue({ data: { id: 'int-1' } });
    getMock.mockResolvedValue({ data: [{ id: 'int-1' }] });
    putMock.mockResolvedValue({ data: { id: 'int-1' } });

    await scheduleInterview('app-1', {
      title: 'Technical Round',
      interviewDate: '2026-06-20',
      startTime: '10:00',
      endTime: '11:00',
      timezone: 'Asia/Kolkata',
      interviewMode: 'ONLINE',
      meetingUrl: 'https://meet.example.com/room',
      interviewRound: 'TECHNICAL',
    });
    expect(postMock).toHaveBeenCalledWith(
      '/api/recruiter/applications/app-1/interviews',
      expect.objectContaining({ title: 'Technical Round' })
    );

    await getRecruiterInterviews({
      date: '2026-06-20',
      jobId: 'job-1',
      student: 'Aarav',
      status: 'CONFIRMED',
    });
    expect(getMock).toHaveBeenCalledWith('/api/recruiter/interviews', {
      params: {
        date: '2026-06-20',
        jobId: 'job-1',
        student: 'Aarav',
        status: 'CONFIRMED',
      },
    });

    await rescheduleInterview('int-1', {
      interviewDate: '2026-06-22',
      startTime: '12:00',
      endTime: '13:00',
      timezone: 'Asia/Kolkata',
      interviewMode: 'OFFLINE',
      venue: 'Room 201',
    });
    expect(putMock).toHaveBeenCalledWith(
      '/api/recruiter/interviews/int-1/reschedule',
      expect.objectContaining({ venue: 'Room 201' })
    );

    await cancelInterview('int-1', 'Panel unavailable');
    expect(postMock).toHaveBeenCalledWith(
      '/api/recruiter/interviews/int-1/cancel',
      { reason: 'Panel unavailable' }
    );

    await completeInterview('int-1');
    expect(postMock).toHaveBeenCalledWith(
      '/api/recruiter/interviews/int-1/complete'
    );

    await submitInterviewFeedback('int-1', {
      technicalRating: 5,
      communicationRating: 4,
      problemSolvingRating: 5,
      overallRating: 5,
      recommendation: 'SELECTED',
    });
    expect(postMock).toHaveBeenCalledWith(
      '/api/recruiter/interviews/int-1/feedback',
      expect.objectContaining({ recommendation: 'SELECTED' })
    );

    await approveRescheduleRequest('int-1', 'req-1', 'Approved');
    expect(postMock).toHaveBeenCalledWith(
      '/api/recruiter/interviews/int-1/reschedule-requests/req-1/approve',
      { reviewerNote: 'Approved' }
    );

    await rejectRescheduleRequest('int-1', 'req-1', 'Slot fixed');
    expect(postMock).toHaveBeenCalledWith(
      '/api/recruiter/interviews/int-1/reschedule-requests/req-1/reject',
      { reviewerNote: 'Slot fixed' }
    );

    await proposeAlternativeSlot('int-1', 'req-1', {
      alternativeDate: '2026-06-28',
      alternativeStartTime: '16:00',
      alternativeEndTime: '17:00',
      reviewerNote: 'Proposing afternoon slot',
    });
    expect(postMock).toHaveBeenCalledWith(
      '/api/recruiter/interviews/int-1/reschedule-requests/req-1/propose-alternative',
      {
        alternativeDate: '2026-06-28',
        alternativeStartTime: '16:00',
        alternativeEndTime: '17:00',
        reviewerNote: 'Proposing afternoon slot',
      }
    );
  });

  it('calls student interview endpoints properly', async () => {
    getMock.mockResolvedValue({ data: [] });
    postMock.mockResolvedValue({ data: { id: 'int-1' } });

    await getStudentInterviews();
    expect(getMock).toHaveBeenCalledWith('/api/student/interviews');

    await acceptInterview('int-1');
    expect(postMock).toHaveBeenCalledWith('/api/student/interviews/int-1/accept');

    await declineInterview('int-1', 'Accepted another offer');
    expect(postMock).toHaveBeenCalledWith(
      '/api/student/interviews/int-1/decline',
      { reason: 'Accepted another offer' }
    );

    await requestInterviewReschedule('int-1', {
      proposedDate: '2026-06-25',
      proposedStartTime: '15:00',
      proposedEndTime: '16:00',
      reasonCategory: 'EXAM_COMMITMENT',
      reason: 'Exam overlap',
      additionalMessage: 'Any afternoon slot works',
    });
    expect(postMock).toHaveBeenCalledWith(
      '/api/student/interviews/int-1/reschedule-request',
      expect.objectContaining({ reason: 'Exam overlap' })
    );
  });

  it('calls notification endpoints properly', async () => {
    getMock.mockResolvedValueOnce({ data: [{ id: 'notif-1' }] });
    const list = await getNotifications();
    expect(list).toEqual([{ id: 'notif-1' }]);

    getMock.mockResolvedValueOnce({ data: { unreadCount: 3 } });
    const count = await getUnreadNotificationCount();
    expect(count).toBe(3);

    patchMock.mockResolvedValueOnce({ data: { id: 'notif-1', read: true } });
    await markNotificationRead('notif-1');
    expect(patchMock).toHaveBeenCalledWith('/api/notifications/notif-1/read');

    patchMock.mockResolvedValueOnce({ data: undefined });
    await markAllNotificationsRead();
    expect(patchMock).toHaveBeenCalledWith('/api/notifications/read-all');
  });
});
