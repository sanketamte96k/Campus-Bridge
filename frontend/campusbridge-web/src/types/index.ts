export type Role = 'STUDENT' | 'RECRUITER';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role: Role;
}

export type Branch = 'CS' | 'IT' | 'ENTC' | 'MECH' | 'CIVIL';

export interface EligibilityRule {
  allowedBranches: Branch[];
  minCgpa: number;
  maxBacklogs: number;
  requiredSkills: string[];
}

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  packageLpa: number;
  deadline: string; // ISO date, e.g. "2026-12-15"
  description: string;
  rules: EligibilityRule;
  postedBy?: string;
}

export type NewJobInput = Omit<Job, 'id' | 'postedBy'>;

export type ApplicationStatus =
  | 'APPLIED'
  | 'SHORTLISTED'
  | 'INTERVIEW_SCHEDULED'
  | 'INTERVIEW_CONFIRMED'
  | 'INTERVIEW_COMPLETED'
  | 'SELECTED'
  | 'REJECTED'
  | 'WITHDRAWN';

export interface Application {
  id: string;
  jobId: string;
  userId: string;
  status: ApplicationStatus;
  appliedAt: string; // ISO datetime
  decisionAt?: string | null;
}

export interface StudentProfile {
  branch: Branch;
  cgpa: number;
  activeBacklogs: number;
  skills: string[];
}

export interface ResumeMetadata {
  id: string;
  fileName: string;
  contentType: string;
  fileSize: number;
  uploadedAt: string;
}

export interface Applicant {
  application: Application;
  name: string;
  email: string;
  profile: StudentProfile | null;
  resume?: ResumeMetadata | null;
}

export type EligibilityRuleKey = 'BRANCH' | 'CGPA' | 'BACKLOGS' | 'SKILLS';

export interface EligibilityCheck {
  rule: EligibilityRuleKey;
  passed: boolean;
  message: string;
}

export interface EligibilityResult {
  eligible: boolean;
  checks: EligibilityCheck[];
}

export interface SkillGap {
  matchedSkills: string[];
  missingSkills: string[];
  cgpaGap: number;
  backlogsOver: number;
  branchAllowed: boolean;
  requiredBranches: Branch[];
  closeToEligible: boolean;
}

export interface LearningPlanStep {
  skill: string;
  whyItMatters: string;
  practiceIdeas: string[];
  estimatedHours: number;
}

export interface LearningPlan {
  aiGenerated: boolean;
  disclaimer: string;
  summary: string;
  steps: LearningPlanStep[];
}

export type InterviewMode = 'ONLINE' | 'OFFLINE';

export type InterviewRound =
  | 'TECHNICAL'
  | 'HR'
  | 'CODING'
  | 'MANAGERIAL'
  | 'OTHER';

export type InterviewStatus =
  | 'PENDING_RESPONSE'
  | 'CONFIRMED'
  | 'RESCHEDULE_REQUESTED'
  | 'DECLINED'
  | 'CANCELLED'
  | 'COMPLETED';

export type RescheduleReasonCategory =
  | 'EMERGENCY'
  | 'MEDICAL'
  | 'FAMILY'
  | 'EXAM_COMMITMENT'
  | 'TECHNICAL_ISSUE'
  | 'OTHER';

export type RescheduleRequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'ALTERNATIVE_PROPOSED';

export type InterviewRecommendation =
  | 'SELECTED'
  | 'REJECTED'
  | 'FURTHER_ROUND';

export type NotificationType =
  | 'INTERVIEW_SCHEDULED'
  | 'INTERVIEW_RESCHEDULED'
  | 'INTERVIEW_CANCELLED'
  | 'RESCHEDULE_APPROVED'
  | 'RESCHEDULE_REJECTED'
  | 'RESCHEDULE_ALTERNATIVE_PROPOSED'
  | 'INTERVIEW_ACCEPTED'
  | 'INTERVIEW_DECLINED'
  | 'RESCHEDULE_REQUESTED'
  | 'APPLICATION_DECISION';

export interface InterviewRescheduleRequestItem {
  id: string;
  interviewId: string;
  originalDate: string | null;
  originalStartTime: string | null;
  originalEndTime: string | null;
  proposedDate: string;
  proposedStartTime: string;
  proposedEndTime: string;
  alternativeDate: string | null;
  alternativeStartTime: string | null;
  alternativeEndTime: string | null;
  reasonCategory: RescheduleReasonCategory;
  reason: string;
  additionalMessage: string | null;
  status: RescheduleRequestStatus;
  reviewerNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
  finalConfirmedAt: string | null;
}

export interface RecruiterInterviewFeedback {
  id: string;
  interviewId: string;
  technicalRating: number;
  communicationRating: number;
  problemSolvingRating: number;
  overallRating: number;
  strengths: string | null;
  improvementAreas: string | null;
  interviewerNotes: string | null;
  recommendation: InterviewRecommendation;
  createdAt: string;
  updatedAt: string;
}

export interface StudentInterviewFeedback {
  overallRating: number;
  strengths: string | null;
  improvementAreas: string | null;
  recommendation: InterviewRecommendation;
}

export interface RecruiterInterview {
  id: string;
  applicationId: string;
  applicationStatus: ApplicationStatus;
  jobId: string;
  jobTitle: string;
  company: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentProfile: StudentProfile | null;
  studentResume: ResumeMetadata | null;
  roundNumber: number;
  title: string;
  interviewDate: string;
  startTime: string;
  endTime: string;
  timezone: string;
  interviewMode: InterviewMode;
  meetingUrl: string | null;
  venue: string | null;
  interviewRound: InterviewRound;
  instructions: string | null;
  status: InterviewStatus;
  responseReason: string | null;
  createdAt: string;
  respondedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  rescheduleRequests: InterviewRescheduleRequestItem[];
  feedback: RecruiterInterviewFeedback | null;
}

export interface StudentInterview {
  id: string;
  applicationId: string;
  applicationStatus: ApplicationStatus;
  jobId: string;
  jobTitle: string;
  company: string;
  jobLocation?: string | null;
  recruiterName: string;
  recruiterEmail: string;
  roundNumber: number;
  title: string;
  interviewDate: string;
  startTime: string;
  endTime: string;
  timezone: string;
  interviewMode: InterviewMode;
  meetingUrl: string | null;
  venue: string | null;
  interviewRound: InterviewRound;
  instructions: string | null;
  status: InterviewStatus;
  responseReason: string | null;
  createdAt: string;
  respondedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  rescheduleRequests: InterviewRescheduleRequestItem[];
  feedback: StudentInterviewFeedback | null;
}

export interface ScheduleInterviewInput {
  title: string;
  interviewDate: string;
  startTime: string;
  endTime: string;
  timezone: string;
  interviewMode: InterviewMode;
  meetingUrl?: string | null;
  venue?: string | null;
  interviewRound: InterviewRound;
  instructions?: string | null;
}

export interface RescheduleInterviewInput {
  interviewDate: string;
  startTime: string;
  endTime: string;
  timezone: string;
  interviewMode?: InterviewMode;
  meetingUrl?: string | null;
  venue?: string | null;
  instructions?: string | null;
  reviewerNote?: string | null;
}

export interface StudentRescheduleRequestInput {
  proposedDate: string;
  proposedStartTime: string;
  proposedEndTime: string;
  reasonCategory: RescheduleReasonCategory;
  reason: string;
  additionalMessage?: string | null;
}

export interface ProposeAlternativeInput {
  alternativeDate: string;
  alternativeStartTime: string;
  alternativeEndTime: string;
  reviewerNote?: string | null;
}

export interface InterviewFeedbackInput {
  technicalRating: number;
  communicationRating: number;
  problemSolvingRating: number;
  overallRating: number;
  strengths?: string | null;
  improvementAreas?: string | null;
  interviewerNotes?: string | null;
  recommendation: InterviewRecommendation;
}

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedApplicationId: string | null;
  relatedInterviewId: string | null;
  read: boolean;
  createdAt: string;
}
