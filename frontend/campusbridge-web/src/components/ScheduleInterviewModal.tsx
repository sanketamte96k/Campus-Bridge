import { X } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactElement } from 'react';
import { Button } from './Button';
import {
  DEFAULT_INTERVIEW_TIMEZONE,
  INTERVIEW_ROUND_LABELS,
  normalizeTimeHHmm,
  validateRescheduleInterview,
  validateScheduleInterview,
} from '../features/interviews/interviewValidation';
import type {
  InterviewMode,
  InterviewRound,
  RecruiterInterview,
  RescheduleInterviewInput,
  ScheduleInterviewInput,
} from '../types';

interface ScheduleInterviewModalProps {
  isOpen: boolean;
  mode: 'schedule' | 'reschedule';
  candidateName: string;
  jobTitle: string;
  existingInterview?: RecruiterInterview | null;
  isSubmitting: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onSubmitSchedule?: (payload: ScheduleInterviewInput) => Promise<void> | void;
  onSubmitReschedule?: (
    payload: RescheduleInterviewInput
  ) => Promise<void> | void;
}

const ROUNDS: InterviewRound[] = [
  'TECHNICAL',
  'CODING',
  'MANAGERIAL',
  'HR',
  'OTHER',
];

export function ScheduleInterviewModal({
  isOpen,
  mode,
  candidateName,
  jobTitle,
  existingInterview,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmitSchedule,
  onSubmitReschedule,
}: ScheduleInterviewModalProps): ReactElement | null {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <ScheduleInterviewModalContent
      key={`${mode}-${existingInterview?.id ?? 'new'}-${candidateName}`}
      mode={mode}
      candidateName={candidateName}
      jobTitle={jobTitle}
      existingInterview={existingInterview}
      isSubmitting={isSubmitting}
      errorMessage={errorMessage}
      onClose={onClose}
      onSubmitSchedule={onSubmitSchedule}
      onSubmitReschedule={onSubmitReschedule}
    />
  );
}

function ScheduleInterviewModalContent({
  mode,
  candidateName,
  jobTitle,
  existingInterview,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmitSchedule,
  onSubmitReschedule,
}: Omit<ScheduleInterviewModalProps, 'isOpen'>): ReactElement {
  const isReschedule = mode === 'reschedule' && Boolean(existingInterview);
  const [title, setTitle] = useState(
    isReschedule && existingInterview ? existingInterview.title : ''
  );
  const [interviewDate, setInterviewDate] = useState(
    isReschedule && existingInterview ? existingInterview.interviewDate : ''
  );
  const [startTime, setStartTime] = useState(
    isReschedule && existingInterview
      ? normalizeTimeHHmm(existingInterview.startTime)
      : '10:00'
  );
  const [endTime, setEndTime] = useState(
    isReschedule && existingInterview
      ? normalizeTimeHHmm(existingInterview.endTime)
      : '11:00'
  );
  const [timezone, setTimezone] = useState(
    isReschedule && existingInterview
      ? existingInterview.timezone || DEFAULT_INTERVIEW_TIMEZONE
      : DEFAULT_INTERVIEW_TIMEZONE
  );
  const [interviewMode, setInterviewMode] = useState<InterviewMode>(
    isReschedule && existingInterview
      ? existingInterview.interviewMode
      : 'ONLINE'
  );
  const [meetingUrl, setMeetingUrl] = useState(
    isReschedule && existingInterview ? (existingInterview.meetingUrl ?? '') : ''
  );
  const [venue, setVenue] = useState(
    isReschedule && existingInterview ? (existingInterview.venue ?? '') : ''
  );
  const [interviewRound, setInterviewRound] = useState<InterviewRound>(
    isReschedule && existingInterview
      ? existingInterview.interviewRound
      : 'TECHNICAL'
  );
  const [instructions, setInstructions] = useState(
    isReschedule && existingInterview
      ? (existingInterview.instructions ?? '')
      : ''
  );
  const [reviewerNote, setReviewerNote] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setValidationError(null);

    if (mode === 'schedule') {
      const payload: ScheduleInterviewInput = {
        title: title.trim(),
        interviewDate,
        startTime,
        endTime,
        timezone: timezone.trim(),
        interviewMode,
        meetingUrl: interviewMode === 'ONLINE' ? meetingUrl.trim() : null,
        venue: interviewMode === 'OFFLINE' ? venue.trim() : null,
        interviewRound,
        instructions: instructions.trim() || null,
      };
      const error = validateScheduleInterview(payload);
      if (error) {
        setValidationError(error);
        return;
      }
      if (onSubmitSchedule) {
        await onSubmitSchedule(payload);
      }
    } else {
      const payload: RescheduleInterviewInput = {
        interviewDate,
        startTime,
        endTime,
        timezone: timezone.trim(),
        interviewMode,
        meetingUrl: interviewMode === 'ONLINE' ? meetingUrl.trim() : null,
        venue: interviewMode === 'OFFLINE' ? venue.trim() : null,
        instructions: instructions.trim() || null,
        reviewerNote: reviewerNote.trim() || null,
      };
      const error = validateRescheduleInterview(
        payload,
        existingInterview?.interviewMode ?? 'ONLINE'
      );
      if (error) {
        setValidationError(error);
        return;
      }
      if (onSubmitReschedule) {
        await onSubmitReschedule(payload);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="schedule-interview-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-line bg-white shadow-lg">
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2
              id="schedule-interview-modal-title"
              className="text-base font-bold text-ink"
            >
              {mode === 'schedule'
                ? 'Schedule interview'
                : 'Reschedule interview'}
            </h2>
            <p className="mt-0.5 text-xs text-ink/70">
              {candidateName} — {jobTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-ink/60 hover:bg-paper hover:text-ink disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {mode === 'schedule' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="interview-title"
                  className="block text-xs font-semibold text-ink"
                >
                  Interview title
                </label>
                <input
                  id="interview-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Technical Round 1"
                  required
                  className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>

              <div>
                <label
                  htmlFor="interview-round"
                  className="block text-xs font-semibold text-ink"
                >
                  Round
                </label>
                <select
                  id="interview-round"
                  value={interviewRound}
                  onChange={(e) =>
                    setInterviewRound(e.target.value as InterviewRound)
                  }
                  className="mt-1 w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                >
                  {ROUNDS.map((round) => (
                    <option key={round} value={round}>
                      {INTERVIEW_ROUND_LABELS[round]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="interview-timezone"
                  className="block text-xs font-semibold text-ink"
                >
                  Time zone
                </label>
                <input
                  id="interview-timezone"
                  type="text"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  required
                  className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>
            </div>
          )}

          {mode === 'reschedule' && (
            <div>
              <label
                htmlFor="reschedule-timezone"
                className="block text-xs font-semibold text-ink"
              >
                Time zone
              </label>
              <input
                id="reschedule-timezone"
                type="text"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                required
                className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="interview-date"
                className="block text-xs font-semibold text-ink"
              >
                Date
              </label>
              <input
                id="interview-date"
                type="date"
                value={interviewDate}
                onChange={(e) => setInterviewDate(e.target.value)}
                required
                className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
            <div>
              <label
                htmlFor="interview-start-time"
                className="block text-xs font-semibold text-ink"
              >
                Start time
              </label>
              <input
                id="interview-start-time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
                className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
            <div>
              <label
                htmlFor="interview-end-time"
                className="block text-xs font-semibold text-ink"
              >
                End time
              </label>
              <input
                id="interview-end-time"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
                className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-ink">
              Interview mode
            </span>
            <div className="mt-1.5 flex gap-3">
              {(['ONLINE', 'OFFLINE'] as const).map((option) => (
                <label
                  key={option}
                  className={`flex flex-1 cursor-pointer items-center justify-center rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                    interviewMode === option
                      ? 'border-brand bg-brand/10 text-brand'
                      : 'border-line bg-white text-ink/80 hover:bg-paper'
                  }`}
                >
                  <input
                    type="radio"
                    name="interviewMode"
                    value={option}
                    checked={interviewMode === option}
                    onChange={() => setInterviewMode(option)}
                    className="sr-only"
                  />
                  <span>{option === 'ONLINE' ? 'Online' : 'Offline'}</span>
                </label>
              ))}
            </div>
          </div>

          {interviewMode === 'ONLINE' ? (
            <div>
              <label
                htmlFor="interview-meeting-url"
                className="block text-xs font-semibold text-ink"
              >
                Meeting URL
              </label>
              <input
                id="interview-meeting-url"
                type="url"
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
                placeholder="https://meet.google.com/abc-defg-hij"
                required
                className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          ) : (
            <div>
              <label
                htmlFor="interview-venue"
                className="block text-xs font-semibold text-ink"
              >
                Venue / address
              </label>
              <input
                id="interview-venue"
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="Placement Block, Room 302"
                required
                className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="interview-instructions"
              className="block text-xs font-semibold text-ink"
            >
              Instructions or preparation notes (optional)
            </label>
            <textarea
              id="interview-instructions"
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Bring your project architecture notes and join 10 minutes early."
              className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          {mode === 'reschedule' && (
            <div>
              <label
                htmlFor="reschedule-reviewer-note"
                className="block text-xs font-semibold text-ink"
              >
                Message / explanation to student (optional)
              </label>
              <input
                id="reschedule-reviewer-note"
                type="text"
                value={reviewerNote}
                onChange={(e) => setReviewerNote(e.target.value)}
                placeholder="Proposing an alternative slot that works for our interview panel."
                className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          )}

          {(validationError || errorMessage) && (
            <div
              role="alert"
              className="rounded-md border border-alert/20 bg-alert/10 px-3 py-2 text-xs font-medium text-alert"
            >
              {validationError || errorMessage}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={isSubmitting}
              loadingText={
                mode === 'schedule' ? 'Scheduling...' : 'Saving changes...'
              }
            >
              {mode === 'schedule' ? 'Send invitation' : 'Save new time'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
