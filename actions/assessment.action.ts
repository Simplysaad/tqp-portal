// actions/assessment.action.ts
"use server";

import connectDB from "@/lib/db";
// import Assessment from "@/models/assessment.model";
import TutorGroup from "@/models/tutorGroup.model";
import Student from "@/models/student.model";
import { Types } from "mongoose";
import { revalidatePath } from "next/cache";

// =============== ADMIN ===============

import Assessment, { IAssessmentParticipant } from "@/models/assessment.model";

export async function createAssessment(input: {
  title: string;
  type: "monthly_test" | "semester_exam";
  maxScore: number;
  academicYear: number;
  semester: 1 | 2;
  month?: number;
  startDate: Date;
  endDate: Date;
  tutorGroupId?: string;
  meetingLink?: string;
  adminId: string;
  studentIds?: string[];
}) {
  try {
    await connectDB();

    let participants: IAssessmentParticipant[] = [];

    if (input.type === "monthly_test") {
      if (!input.tutorGroupId) {
        return { success: false, error: "tutorGroupId is required for monthly tests" };
      }

      const group = await TutorGroup.findById(input.tutorGroupId).lean<any>();
      if (!group) return { success: false, error: "TutorGroup not found" };

      participants = (group.students || []).map(
        (studentId: Types.ObjectId): IAssessmentParticipant => ({
          student: studentId,
          tutor: group.tutor,
          status: "invited",
        })
      );
    } else {
      const ids = input.studentIds ?? [];
      const students = await Student.find({ _id: { $in: ids } })
        .select("_id tutor")
        .lean<any[]>();

      participants = students.map(
        (s): IAssessmentParticipant => ({
          student: s._id,
          status: "invited",
        })
      );
    }

    // Cast the whole create input to `any` to bypass the strict Model.create
    // overload — participants/tutorGroup unions are runtime-validated by Mongoose.
    const doc: any = await Assessment.create({
      title: input.title,
      type: input.type,
      maxScore: input.maxScore,
      academicYear: input.academicYear,
      semester: input.semester,
      month: input.month,
      startDate: input.startDate,
      endDate: input.endDate,
      tutorGroup: input.tutorGroupId
        ? new Types.ObjectId(input.tutorGroupId)
        : null,
      participants,
      meetingLink: input.meetingLink,
      pseudoLink: "placeholder",
      status: "draft",
      createdBy: new Types.ObjectId(input.adminId),
    } as any);

    const baseUrl =
      process.env.BASE_URL ?? process.env.NEXT_PUBLIC_BASE_URL ?? "";
    const pseudoLink = `${baseUrl}/assessment/join/${doc._id}`;
    await Assessment.findByIdAndUpdate(doc._id, { pseudoLink });

    revalidatePath("/admin/assessments");
    return {
      success: true,
      data: { assessmentId: doc._id.toString(), pseudoLink },
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
export async function publishAssessment(assessmentId: string) {
  try {
    await connectDB();
    const a = await Assessment.findById(assessmentId);
    if (!a) return { success: false, error: "Not found" };
    if (a.status !== "draft") return { success: false, error: "Only drafts can be published" };
    a.status = "open";
    await a.save();
    revalidatePath("/admin/assessments");
    revalidatePath("/tutor/assessments");
    revalidatePath("/student/assessments");
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

/**
 * Shuffles students across tutors (excluding their own tutor), balancing load.
 * Only for semester_exam.
 */
export async function shuffleExamParticipants(assessmentId: string) {
  try {
    await connectDB();
    const assessment = await Assessment.findById(assessmentId);
    if (!assessment) return { success: false, error: "Not found" };
    if (assessment.type !== "semester_exam") {
      return { success: false, error: "Only exams can be shuffled" };
    }

    let studentIds = assessment.participants.map((p) => p.student);
    if (studentIds.length === 0) {
      const all = await Student.find({ status: "active" }).select("_id").lean<any[]>();
      studentIds = all.map((s) => s._id);
    }

    const students = await Student.find({ _id: { $in: studentIds } })
      .select("_id tutor")
      .lean<any[]>();

    const groups = await TutorGroup.find({ isActive: true }).select("tutor").lean<any[]>();
    const tutorIds = Array.from(new Set(groups.map((g) => g.tutor.toString())));
    if (tutorIds.length < 2) {
      return { success: false, error: "At least 2 tutors required to shuffle" };
    }

    // bucket: tutorId -> { tutor, students[] }
    const buckets: Record<string, { tutor: Types.ObjectId; students: Types.ObjectId[] }> = {};
    tutorIds.forEach((tid) => {
      buckets[tid] = { tutor: new Types.ObjectId(tid), students: [] };
    });

    // deterministic-ish random
    const shuffled = [...students].sort(() => Math.random() - 0.5);

    for (const s of shuffled) {
      const ownTutor = s.tutor?.toString();
      const eligible = tutorIds.filter((tid) => tid !== ownTutor);
      if (eligible.length === 0) continue;

      // pick tutor with fewest students so far
      eligible.sort((a, b) => buckets[a].students.length - buckets[b].students.length);
      buckets[eligible[0]].students.push(s._id);
    }

    assessment.participants = Object.values(buckets).flatMap((b) =>
      b.students.map((studentId) => ({
        student: studentId,
        tutor: b.tutor,
        status: "invited" as const,
      }))
    ) as any;

    await assessment.save();
    revalidatePath(`/admin/assessments/${assessmentId}`);
    return { success: true, data: { total: assessment.participants.length } };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function closeAssessment(assessmentId: string) {
  try {
    await connectDB();
    const a = await Assessment.findById(assessmentId);
    if (!a) return { success: false, error: "Not found" };
    if (a.status !== "open") return { success: false, error: "Only open assessments can be closed" };
    a.status = "pending_approval";
    await a.save();
    revalidatePath("/admin/assessments");
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function reviewAssessment(
  assessmentId: string,
  action: "approve" | "reject",
  adminUserId: string
) {
  try {
    await connectDB();
    const a = await Assessment.findById(assessmentId);
    if (!a) return { success: false, error: "Not found" };
    if (a.status !== "pending_approval") {
      return { success: false, error: "Only pending_approval assessments can be reviewed" };
    }
    a.status = action === "approve" ? "approved" : "rejected";
    a.approvedBy = new Types.ObjectId(adminUserId);
    a.approvedAt = new Date();
    await a.save();
    revalidatePath("/admin/assessments");
    revalidatePath("/student/results");
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function updateAssessment(
  assessmentId: string,
  patch: Partial<{
    title: string;
    startDate: Date;
    endDate: Date;
    dateTaken: Date;
    maxScore: number;
    meetingLink: string;
  }>
) {
  try {
    await connectDB();
    const a = await Assessment.findByIdAndUpdate(assessmentId, patch, { new: true });
    if (!a) return { success: false, error: "Not found" };
    revalidatePath("/admin/assessments");
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function deleteAssessment(assessmentId: string) {
  try {
    await connectDB();
    await Assessment.findByIdAndDelete(assessmentId);
    revalidatePath("/admin/assessments");
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// =============== TUTOR ===============

export async function getTutorAssessments(tutorId: string) {
  try {
    await connectDB();
    const assessments = await Assessment.find({
      "participants.tutor": new Types.ObjectId(tutorId),
      status: { $in: ["open", "closed", "pending_approval", "approved"] },
    })
      .populate({
        path: "participants.student",
        select: "user",
        populate: { path: "user", select: "name email" },
      })
      .sort({ startDate: -1 })
      .lean();

    return { success: true, data: JSON.parse(JSON.stringify(assessments)) };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function getAssessmentForTutor(assessmentId: string, tutorId: string) {
  try {
    await connectDB();
    const a = await Assessment.findById(assessmentId)
      .populate({
        path: "participants.student",
        select: "user matricNumber",
        populate: { path: "user", select: "name email" },
      })
      .lean<any>();

    if (!a) return { success: false, error: "Not found" };

    // Only return participants assigned to this tutor
    a.participants = a.participants.filter(
      (p: any) => p.tutor?.toString() === tutorId
    );

    return { success: true, data: JSON.parse(JSON.stringify(a)) };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function submitAssessmentScores(input: {
  assessmentId: string;
  tutorId: string; // tutor._id
  tutorUserId: string; // user._id (for audit)
  scores: Array<{
    studentId: string;
    score: number;
    comment?: string;
    status?: "completed" | "absent";
  }>;
}) {
  try {
    await connectDB();
    const a = await Assessment.findById(input.assessmentId);
    if (!a) return { success: false, error: "Not found" };

    if (!["open", "closed", "pending_approval"].includes(a.status)) {
      return { success: false, error: "Scores cannot be entered for this assessment status" };
    }

    for (const s of input.scores) {
      const p = a.participants.find((pp) => pp.student.toString() === s.studentId);
      if (!p) continue;
      if (p.tutor?.toString() !== input.tutorId) continue; // not their student

      if (s.score < 0 || s.score > a.maxScore) {
        return { success: false, error: `Score must be between 0 and ${a.maxScore}` };
      }

      const alreadyEntered = p.score !== null && p.score !== undefined;
      p.score = s.score;
      p.comment = s.comment ?? p.comment;
      p.status = s.status ?? "completed";
      p.completedAt = p.completedAt ?? new Date();

      if (alreadyEntered) {
        p.editedBy = new Types.ObjectId(input.tutorUserId);
        p.editedAt = new Date();
      } else {
        p.enteredBy = new Types.ObjectId(input.tutorUserId);
        p.enteredAt = new Date();
      }
    }

    await a.save();
    revalidatePath(`/tutor/assessments/${input.assessmentId}/scores`);
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

/** Admin can edit any participant's score */
export async function adminEditParticipantScore(input: {
  assessmentId: string;
  studentId: string;
  score: number;
  comment?: string;
  status?: "completed" | "absent";
  adminUserId: string;
}) {
  try {
    await connectDB();
    const a = await Assessment.findById(input.assessmentId);
    if (!a) return { success: false, error: "Not found" };

    const p = a.participants.find((pp) => pp.student.toString() === input.studentId);
    if (!p) return { success: false, error: "Participant not found" };
    if (input.score < 0 || input.score > a.maxScore) {
      return { success: false, error: `Score must be between 0 and ${a.maxScore}` };
    }

    p.score = input.score;
    p.comment = input.comment ?? p.comment;
    p.status = input.status ?? "completed";
    p.editedBy = new Types.ObjectId(input.adminUserId);
    p.editedAt = new Date();

    await a.save();
    revalidatePath(`/admin/assessments/${input.assessmentId}`);
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function setTutorMeetingLink(
  assessmentId: string,
  tutorId: string,
  meetingLink: string
) {
  try {
    await connectDB();
    const a = await Assessment.findById(assessmentId);
    if (!a) return { success: false, error: "Not found" };

    const existing = a.tutorMeetingLinks.find(
      (l: any) => l.tutor.toString() === tutorId
    );
    if (existing) existing.meetingLink = meetingLink;
    else
      a.tutorMeetingLinks.push({
        tutor: new Types.ObjectId(tutorId),
        meetingLink,
      });

    await a.save();
    revalidatePath(`/tutor/assessments/${assessmentId}`);
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// =============== STUDENT ===============

export async function getStudentAssessments(studentId: string) {
  try {
    await connectDB();
    const assessments = await Assessment.find({
      "participants.student": new Types.ObjectId(studentId),
      status: { $in: ["open", "closed", "pending_approval", "approved"] },
    })
      .sort({ startDate: -1 })
      .lean<any[]>();

    // Only return this student's own participant record
    const filtered = assessments.map((a) => ({
      ...a,
      participants: a.participants.filter(
        (p: any) => p.student.toString() === studentId
      ),
    }));

    return { success: true, data: JSON.parse(JSON.stringify(filtered)) };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

/**
 * Called by the pseudo-link route.
 * Records join timestamp and returns the meeting link.
 */
export async function recordAssessmentJoin(assessmentId: string, studentId: string) {
  try {
    await connectDB();
    const a = await Assessment.findById(assessmentId);
    if (!a) return { success: false, error: "Assessment not found" };
    if (a.status !== "open") return { success: false, error: "Assessment is not open" };

    const now = new Date();
    if (now < a.startDate || now > a.endDate) {
      return { success: false, error: "Outside active window" };
    }

    const p = a.participants.find((pp) => pp.student.toString() === studentId);
    if (!p) return { success: false, error: "Not a participant" };

    if (p.status === "invited") {
      p.status = "joined";
      p.joinedAt = now;
      await a.save();
    }

    // Resolve meeting link: participant override -> tutor-specific -> global
    let meetingLink: string | undefined = p.meetingLink || undefined;
    if (!meetingLink && p.tutor) {
      meetingLink = a.tutorMeetingLinks.find(
        (l: any) => l.tutor.toString() === p.tutor!.toString()
      )?.meetingLink;
    }
    meetingLink = meetingLink || a.meetingLink;

    if (!meetingLink) {
      return { success: false, error: "No meeting link configured. Contact your tutor." };
    }
    return { success: true, data: { meetingLink } };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function getStudentApprovedResults(studentId: string) {
  try {
    await connectDB();
    const assessments = await Assessment.find({
      "participants.student": new Types.ObjectId(studentId),
      status: "approved",
    })
      .sort({ academicYear: -1, semester: -1, dateTaken: -1 })
      .lean<any[]>();

    const results = assessments.map((a) => {
      const p = a.participants.find(
        (pp: any) => pp.student.toString() === studentId
      );
      return {
        assessmentId: a._id,
        title: a.title,
        type: a.type,
        maxScore: a.maxScore,
        academicYear: a.academicYear,
        semester: a.semester,
        month: a.month,
        dateTaken: a.dateTaken,
        score: p?.score ?? null,
        comment: p?.comment ?? null,
        status: p?.status ?? "invited",
      };
    });

    return { success: true, data: JSON.parse(JSON.stringify(results)) };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

/**
 * Cumulative percentage for a semester:
 *   sum(actual) / sum(maxScore) * 100
 * Absent or un-scored count as 0 on actual but still contribute to denominator.
 */
export async function getCumulativeResult(
  studentId: string,
  academicYear: number,
  semester: 1 | 2
) {
  try {
    await connectDB();
    const assessments = await Assessment.find({
      "participants.student": new Types.ObjectId(studentId),
      academicYear,
      semester,
      status: "approved",
    }).lean<any[]>();

    let actual = 0;
    let expected = 0;
    const breakdown = assessments.map((a) => {
      const p = a.participants.find(
        (pp: any) => pp.student.toString() === studentId
      );
      const score = p?.score ?? 0;
      actual += score;
      expected += a.maxScore;
      return {
        assessmentId: a._id,
        title: a.title,
        type: a.type,
        month: a.month,
        score,
        maxScore: a.maxScore,
      };
    });

    const percentage = expected > 0 ? (actual / expected) * 100 : 0;

    return {
      success: true,
      data: {
        academicYear,
        semester,
        actual,
        expected,
        percentage: Math.round(percentage * 100) / 100,
        breakdown,
      },
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}