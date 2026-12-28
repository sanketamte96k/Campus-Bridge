import { describe, expect, it } from 'vitest';
import type { ApplicationStatus } from '../../types';
import {
  allowedRecruiterStatusButtons,
  allowedTransitions,
  canScheduleInterviewForApplication,
  canTransition,
} from './transitions';

describe('application transitions', () => {
  const allStatuses: ApplicationStatus[] = [
    'APPLIED',
    'SHORTLISTED',
    'INTERVIEW_SCHEDULED',
    'INTERVIEW_CONFIRMED',
    'INTERVIEW_COMPLETED',
    'SELECTED',
    'REJECTED',
    'WITHDRAWN',
  ];

  const allowedPairs: [ApplicationStatus, ApplicationStatus][] = [
    ['APPLIED', 'SHORTLISTED'],
    ['APPLIED', 'REJECTED'],
    ['SHORTLISTED', 'INTERVIEW_SCHEDULED'],
    ['SHORTLISTED', 'REJECTED'],
    ['INTERVIEW_SCHEDULED', 'INTERVIEW_CONFIRMED'],
    ['INTERVIEW_SCHEDULED', 'SHORTLISTED'],
    ['INTERVIEW_SCHEDULED', 'REJECTED'],
    ['INTERVIEW_CONFIRMED', 'INTERVIEW_COMPLETED'],
    ['INTERVIEW_CONFIRMED', 'INTERVIEW_SCHEDULED'],
    ['INTERVIEW_CONFIRMED', 'SHORTLISTED'],
    ['INTERVIEW_CONFIRMED', 'REJECTED'],
    ['INTERVIEW_COMPLETED', 'SELECTED'],
    ['INTERVIEW_COMPLETED', 'REJECTED'],
    ['INTERVIEW_COMPLETED', 'INTERVIEW_SCHEDULED'],
  ];

  it('returns true for every allowed move', () => {
    for (const [from, to] of allowedPairs) {
      expect(canTransition(from, to)).toBe(true);
    }
  });

  it('blocks direct SHORTLISTED -> SELECTED without an interview', () => {
    expect(canTransition('SHORTLISTED', 'SELECTED')).toBe(false);
    expect(allowedRecruiterStatusButtons('SHORTLISTED')).toEqual(['REJECTED']);
  });

  it('returns false for every other pair of statuses across all 8x8 combinations', () => {
    const isAllowed = (from: ApplicationStatus, to: ApplicationStatus): boolean =>
      allowedPairs.some(([f, t]) => f === from && t === to);

    for (const from of allStatuses) {
      for (const to of allStatuses) {
        if (!isAllowed(from, to)) {
          expect(canTransition(from, to)).toBe(false);
        }
      }
    }
  });

  it('returns an empty allowedTransitions array for terminal states', () => {
    expect(allowedTransitions('SELECTED')).toEqual([]);
    expect(allowedTransitions('REJECTED')).toEqual([]);
    expect(allowedTransitions('WITHDRAWN')).toEqual([]);
  });

  it('identifies statuses eligible for scheduling an interview', () => {
    expect(canScheduleInterviewForApplication('SHORTLISTED')).toBe(true);
    expect(canScheduleInterviewForApplication('INTERVIEW_COMPLETED')).toBe(true);
    expect(canScheduleInterviewForApplication('APPLIED')).toBe(false);
    expect(canScheduleInterviewForApplication('SELECTED')).toBe(false);
  });
});
