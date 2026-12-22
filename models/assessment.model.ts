// models/assessment.model.ts
import mongoose, { Schema, Document, Model, model, Types } from "mongoose";

export type AssessmentType = "monthly_test" | "semester_exam";

export type AssessmentStatus =
  | "draft"
  | "open"
  | "closed"
  | "pending_approval"
  | "approved"
  | "rejected";

export type ParticipantStatus = "invited" | "joined" | "completed" | "absent";

export interface IAssessmentParticipant {
  student: Types.ObjectId;
  /** For exams: the examining tutor (NOT the student's own tutor).
   *  For monthly tests: the tutorGroup's tutor. */
  tutor?: Types.ObjectId;

  score?: number | null;
  comment?: string;

  status: ParticipantStatus;

  /** When the student clicked the pseudo-link and was redirected */
  joinedAt?: Date;
  completedAt?: Date;

  /** Audit trail for score entry / edits */
  enteredBy?: Types.ObjectId;
  enteredAt?: Date;
  editedBy?: Types.ObjectId;
  editedAt?: Date;

  /** Optional per-student meeting link override */
  meetingLink?: string;
}

export interface ITutorMeetingLink {
  tutor: Types.ObjectId;
  meetingLink: string;
}

export interface IAssessment {
  title: string;
  type: AssessmentType;

  /** 20 for monthly tests, 60 for exams */
  maxScore: number;

  academicYear: number;
  semester: 1 | 2;
  month?: number; // 1-12 for monthly tests

  startDate: Date;
  endDate: Date;
  dateTaken?: Date;

  /** Present for monthly tests; empty for exams */
  tutorGroup?: Types.ObjectId;

  participants: IAssessmentParticipant[];
  tutorMeetingLinks: ITutorMeetingLink[];

  /** Default meeting link for the whole assessment */
  meetingLink?: string;

  /** Pseudo link shared with students: /assessment/join/:id */
  pseudoLink: string;

  status: AssessmentStatus;

  createdBy: Types.ObjectId; // admin user
  approvedBy?: Types.ObjectId;
  approvedAt?: Date;

  createdAt?: Date;
  updatedAt?: Date;
}

export interface IAssessmentDocument extends IAssessment, Document {
  _id: Types.ObjectId;
}

export interface IAssessmentModel extends Model<IAssessmentDocument> {}

// ---------- Schemas ----------

const participantSchema = new Schema<IAssessmentParticipant>(
  {
    student: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    tutor: { type: Schema.Types.ObjectId, ref: "Tutor", default: null },
    score: { type: Number, min: 0, default: null },
    comment: { type: String, trim: true },
    status: {
      type: String,
      enum: ["invited", "joined", "completed", "absent"],
      default: "invited",
    },
    joinedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    enteredBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    enteredAt: { type: Date, default: null },
    editedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    editedAt: { type: Date, default: null },
    meetingLink: { type: String, trim: true },
  },
  { _id: false }
);

const tutorMeetingLinkSchema = new Schema<ITutorMeetingLink>(
  {
    tutor: { type: Schema.Types.ObjectId, ref: "Tutor", required: true },
    meetingLink: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const assessmentSchema = new Schema<IAssessmentDocument>(
  {
    title: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["monthly_test", "semester_exam"],
      required: true,
      index: true,
    },
    maxScore: { type: Number, required: true, min: 1 },
    academicYear: { type: Number, required: true, index: true },
    semester: { type: Number, enum: [1, 2], required: true, index: true },
    month: { type: Number, min: 1, max: 12 },

    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    dateTaken: { type: Date, default: null },

    tutorGroup: {
      type: Schema.Types.ObjectId,
      ref: "TutorGroup",
      default: null,
      index: true,
    },

    participants: [participantSchema],
    tutorMeetingLinks: [tutorMeetingLinkSchema],

    meetingLink: { type: String, trim: true },
    pseudoLink: { type: String, required: true },

    status: {
      type: String,
      enum: ["draft", "open", "closed", "pending_approval", "approved", "rejected"],
      default: "draft",
      index: true,
    },

    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

assessmentSchema.index({ academicYear: 1, semester: 1, type: 1 });
assessmentSchema.index({ "participants.student": 1 });
assessmentSchema.index({ "participants.tutor": 1 });

const Assessment =
  (mongoose.models.Assessment as IAssessmentModel) ||
  model<IAssessmentDocument, IAssessmentModel>("Assessment", assessmentSchema);

export default Assessment;