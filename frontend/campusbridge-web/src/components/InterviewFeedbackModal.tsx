import { X } from 'lucide-react';
import { useState, type FormEvent, type ReactElement } from 'react';
import { Button } from './Button';
import {
  RECOMMENDATION_LABELS,
  validateInterviewFeedback,
} from '../features/interviews/interviewValidation';
import type {
  InterviewFeedbackInput,
  InterviewRecommendation,
  RecruiterInterview,
} from '../types';

interface InterviewFeedbackModalProps {
  isOpen: boolean;
  interview: RecruiterInterview | null;
  isSubmitting: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onSubmit: (payload: InterviewFeedbackInput) => Promise<void> | void;
}

const RECOMMENDATIONS: InterviewRecommendation[] = [
  'FURTHER_ROUND',
  'SELECTED',
  'REJECTED',
];

export function InterviewFeedbackModal({
  isOpen,
  interview,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: InterviewFeedbackModalProps): ReactElement | null {
  if (!isOpen || !interview) {
    return null;
  }

  return (
    <InterviewFeedbackModalContent
      key={interview.id}
      interview={interview}
      isSubmitting={isSubmitting}
      errorMessage={errorMessage}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

function InterviewFeedbackModalContent({
  interview,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: Omit<InterviewFeedbackModalProps, 'isOpen'> & {
  interview: RecruiterInterview;
}): ReactElement {
  const [technicalRating, setTechnicalRating] = useState(4);
  const [communicationRating, setCommunicationRating] = useState(4);
  const [problemSolvingRating, setProblemSolvingRating] = useState(4);
  const [overallRating, setOverallRating] = useState(4);
  const [strengths, setStrengths] = useState('');
  const [improvementAreas, setImprovementAreas] = useState('');
  const [interviewerNotes, setInterviewerNotes] = useState('');
  const [recommendation, setRecommendation] =
    useState<InterviewRecommendation>('FURTHER_ROUND');
  const [confirmDecision, setConfirmDecision] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const buildPayload = (): InterviewFeedbackInput => ({
    technicalRating,
    communicationRating,
    problemSolvingRating,
    overallRating,
    strengths: strengths.trim() || null,
    improvementAreas: improvementAreas.trim() || null,
    interviewerNotes: interviewerNotes.trim() || null,
    recommendation,
  });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setValidationError(null);
    const payload = buildPayload();
    const error = validateInterviewFeedback(payload);
    if (error) {
      setValidationError(error);
      return;
    }

    if (
      (recommendation === 'SELECTED' || recommendation === 'REJECTED') &&
      !confirmDecision
    ) {
      setConfirmDecision(true);
      return;
    }

    await onSubmit(payload);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="interview-feedback-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-line bg-white shadow-lg">
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2
              id="interview-feedback-modal-title"
              className="text-base font-bold text-ink"
            >
              Interview feedback and decision
            </h2>
            <p className="mt-0.5 text-xs text-ink/70">
              {interview.studentName} — Round {interview.roundNumber}:{' '}
              {interview.title}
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
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              {
                id: 'rating-tech',
                label: 'Technical knowledge (1–5)',
                value: technicalRating,
                setter: setTechnicalRating,
              },
              {
                id: 'rating-comm',
                label: 'Communication (1–5)',
                value: communicationRating,
                setter: setCommunicationRating,
              },
              {
                id: 'rating-ps',
                label: 'Problem solving (1–5)',
                value: problemSolvingRating,
                setter: setProblemSolvingRating,
              },
              {
                id: 'rating-overall',
                label: 'Overall rating (1–5)',
                value: overallRating,
                setter: setOverallRating,
              },
            ].map((item) => (
              <div key={item.id}>
                <label
                  htmlFor={item.id}
                  className="block text-xs font-semibold text-ink"
                >
                  {item.label}
                </label>
                <select
                  id={item.id}
                  value={item.value}
                  onChange={(e) => {
                    item.setter(Number(e.target.value));
                    setConfirmDecision(false);
                  }}
                  className="mt-1 w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                >
                  {[1, 2, 3, 4, 5].map((score) => (
                    <option key={score} value={score}>
                      {score} / 5
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div>
            <label
              htmlFor="feedback-strengths"
              className="block text-xs font-semibold text-ink"
            >
              Strengths
            </label>
            <textarea
              id="feedback-strengths"
              rows={2}
              value={strengths}
              onChange={(e) => setStrengths(e.target.value)}
              placeholder="Clear explanation of API design and SQL indexing."
              className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <div>
            <label
              htmlFor="feedback-improvements"
              className="block text-xs font-semibold text-ink"
            >
              Improvement areas
            </label>
            <textarea
              id="feedback-improvements"
              rows={2}
              value={improvementAreas}
              onChange={(e) => setImprovementAreas(e.target.value)}
              placeholder="Can practice more concurrency edge cases."
              className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <div>
            <label
              htmlFor="feedback-private-notes"
              className="block text-xs font-semibold text-ink"
            >
              Private interviewer notes
            </label>
            <p className="text-[11px] text-ink/60">
              Visible only to you. Never shared with the student.
            </p>
            <textarea
              id="feedback-private-notes"
              rows={2}
              value={interviewerNotes}
              onChange={(e) => setInterviewerNotes(e.target.value)}
              placeholder="Internal calibration notes..."
              className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-ink">
              Final recommendation
            </span>
            <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
              {RECOMMENDATIONS.map((rec) => (
                <label
                  key={rec}
                  className={`flex cursor-pointer items-center justify-center rounded-md border px-3 py-2 text-center text-xs font-semibold transition-colors ${
                    recommendation === rec
                      ? rec === 'REJECTED'
                        ? 'border-alert bg-alert/10 text-alert'
                        : 'border-brand bg-brand/10 text-brand'
                      : 'border-line bg-white text-ink/80 hover:bg-paper'
                  }`}
                >
                  <input
                    type="radio"
                    name="recommendation"
                    value={rec}
                    checked={recommendation === rec}
                    onChange={() => {
                      setRecommendation(rec);
                      setConfirmDecision(false);
                    }}
                    className="sr-only"
                  />
                  <span>{RECOMMENDATION_LABELS[rec]}</span>
                </label>
              ))}
            </div>
          </div>

          {confirmDecision && (
            <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Submitting{' '}
              <span className="font-semibold">
                {recommendation === 'SELECTED' ? 'Select candidate' : 'Reject candidate'}
              </span>{' '}
              will finalize the application status and notify the student. Click
              &ldquo;Confirm and submit&rdquo; to proceed.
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
              loadingText="Submitting..."
            >
              {confirmDecision ? 'Confirm and submit' : 'Submit feedback'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
