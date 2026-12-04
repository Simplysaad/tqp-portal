"use server";

import connectDB from "@/lib/db";
import "@/models/user.model";
import Schedule from "@/models/schedule.model";
import Student, { IStudentDocument } from "@/models/student.model";
import Tutor from "@/models/tutor.model";
import TutorGroup, { ITutorGroupRules } from "@/models/tutorGroup.model";
import { IUser } from "@/models/user.model";
import { revalidatePath } from "next/cache";
import mongoose from "mongoose";

export interface ActionResult {
  success: boolean;
  message: string;
}

export interface StudentAssignmentResult {
  studentId: string;
  assigned: boolean;
  reason?: string;
}

export interface BulkActionResult {
  success: boolean;
  message: string;
  summary: {
    totalRequested: number;
    assignedCount: number;
    failedCount: number;
    results: StudentAssignmentResult[];
  };
}

export interface AutoAssignStudentResult {
  studentId: string;
  studentName?: string;
  assigned: boolean;
  assignedGroupId?: string;
  reason?: string;
}

export interface AutoAssignActionResult {
  success: boolean;
  message: string;
  summary: {
    totalRequested: number;
    assignedCount: number;
    unassignedCount: number;
    results: AutoAssignStudentResult[];
  };
}

export interface ManualAssignmentStudentInfo {
  _id: string;
  name: string;
  email: string;
  gender: string;
  program: string;
  preferredTime?: string;
  currentMemorizationLabel: string;
}

export interface ManualAssignmentTutorRow {
  tutorId: string;
  groupId: string;
  groupName: string;
  name: string;
  email: string;
  gender: string;
  surahFrom: string;
  surahTo: string;
  memorizationRangeLabel: string;
  assignedCount: number;
  maxCapacity: number;
  schedulesSummary: string;
  assignedStudents: ManualAssignmentStudentInfo[];
}

export interface ManualBulkAssignmentData {
  tutors: ManualAssignmentTutorRow[];
  unassignedStudents: ManualAssignmentStudentInfo[];
  totalStudentsCount: number;
}

export interface AssignmentTableRow {
  groupId: string;
  groupName: string;
  tutorName: string;
  tutorEmail: string;
  capacity: string;
  schedulesSummary: string;
  students: Array<{
    id: string;
    name: string;
    email: string;
    gender: string;
    juz: number | string;
    preferredTime?: string;
  }>;
  program: string;
}

const DEFAULT_CAPACITY = 10;

export async function getUnassignedStudentIds(): Promise<string[]> {
  await connectDB();
  const unassignedStudents = await Student.find(
    { $or: [{ tutor: null }, { tutor: { $exists: false } }] },
    "_id",
  ).lean();
  return unassignedStudents.map((s) => s._id.toString());
}

export async function getUnassignedStudents(): Promise<IStudentDocument[]> {
  await connectDB();
  const unassignedStudents = await Student.find({
    $or: [{ tutor: null }, { tutor: { $exists: false } }],
  }).lean();
  return JSON.parse(JSON.stringify(unassignedStudents));
}

function formatStudentProgressLabel(student: any): string {
  const mem = student?.currentMemorization;
  const pos = student?.currentPosition;

  if (mem?.surah) {
    const ayahPart = mem.aayah ? ` (Ayah ${mem.aayah})` : "";
    const juzPart = mem.juz ? ` • Juz ${mem.juz}` : "";
    return `${mem.surah}${ayahPart}${juzPart}`;
  }

  if (pos?.chapter) {
    const pagePart = pos.page ? ` (Page ${pos.page})` : "";
    const secPart = pos.section ? ` • ${pos.section}` : "";
    return `${pos.chapter}${pagePart}${secPart}`;
  }

  if (mem?.juz) {
    return `Juz ${mem.juz}`;
  }

  return "Not set";
}

function formatTimeCategory(startTime: number): string {
  if (startTime >= 0 && startTime < 720) return "Morning";
  if (startTime >= 720 && startTime < 1020) return "Afternoon";
  return "Night";
}

export async function getManualBulkAssignmentData(): Promise<{
  success: boolean;
  data?: ManualBulkAssignmentData;
  message?: string;
}> {
  try {
    await connectDB();

    const [tutorsRaw, groupsRaw, studentsRaw] = await Promise.all([
      Tutor.find({ isActive: { $ne: false } })
        .populate({ path: "user", select: "name email" })
        .lean(),
      TutorGroup.find({ isActive: { $ne: false } })
        .populate({
          path: "tutor",
          populate: { path: "user", select: "name email" },
        })
        .populate({
          path: "students",
          populate: { path: "user", select: "name email" },
        })
        .populate({
          path: "schedules",
          model: Schedule,
        })
        .sort({ createdAt: -1 })
        .lean(),
      Student.find({}).populate({ path: "user", select: "name email" }).lean(),
    ]);

    const groupByTutorId = new Map<string, any>();
    for (const grp of groupsRaw as any[]) {
      const tId = (grp.tutor?._id || grp.tutor)?.toString();
      if (tId && !groupByTutorId.has(tId)) {
        groupByTutorId.set(tId, grp);
      }
    }

    const assignedStudentIds = new Set<string>();
    const tutorRows: ManualAssignmentTutorRow[] = [];

    for (const tutor of tutorsRaw as any[]) {
      const tutorIdStr = tutor._id.toString();
      const matchedGroup = groupByTutorId.get(tutorIdStr);

      const groupStudents: ManualAssignmentStudentInfo[] = (
        matchedGroup?.students || []
      ).map((stu: any) => {
        const sId = (stu._id || stu).toString();
        assignedStudentIds.add(sId);
        return {
          _id: sId,
          name: stu.user?.name || stu.name || "Unknown Student",
          email: stu.user?.email || stu.email || "N/A",
          gender: stu.gender || "N/A",
          program: stu.program || "quran",
          preferredTime: stu.preferredTime,
          currentMemorizationLabel: formatStudentProgressLabel(stu),
        };
      });

      const startSurah = tutor.memorizationRange?.start?.surah || "";
      const startAyah = tutor.memorizationRange?.start?.ayah;
      const endSurah = tutor.memorizationRange?.end?.surah || "";
      const endAyah = tutor.memorizationRange?.end?.ayah;

      const surahFrom = startSurah
        ? `${startSurah}${startAyah ? ` (${startAyah})` : ""}`
        : "Not set";
      const surahTo = endSurah
        ? `${endSurah}${endAyah ? ` (${endAyah})` : ""}`
        : "Not set";

      const maxCapacity =
        matchedGroup?.rules?.maxCapacity ??
        tutor.maximumStudents ??
        DEFAULT_CAPACITY;

      const schedulesSummary =
        matchedGroup?.schedules && matchedGroup.schedules.length > 0
          ? matchedGroup.schedules
              .map((s: any) => {
                const day = s.dayOfWeek || s.day || "";
                const time =
                  s.startTime !== undefined
                    ? formatTimeCategory(s.startTime)
                    : "";
                return `${day}${time ? ` (${time})` : ""}`;
              })
              .filter(Boolean)
              .join(", ")
          : "No schedule set";

      tutorRows.push({
        tutorId: tutorIdStr,
        groupId: matchedGroup?._id?.toString() || "",
        groupName:
          matchedGroup?.name ||
          `Group ${
            matchedGroup?._id?.toString().slice(-4) || tutorIdStr.slice(-4)
          }`,
        name: tutor.user?.name || "Unnamed Tutor",
        email: tutor.user?.email || "N/A",
        gender: tutor.gender || "N/A",
        surahFrom,
        surahTo,
        memorizationRangeLabel: `${surahFrom} → ${surahTo}`,
        assignedCount: groupStudents.length,
        maxCapacity,
        schedulesSummary,
        assignedStudents: groupStudents,
      });
    }

    // Also include any active TutorGroups whose tutor wasn't matched above
    for (const grp of groupsRaw as any[]) {
      const tId = (grp.tutor?._id || grp.tutor)?.toString();
      const alreadyIncluded = tutorRows.some(
        (row) =>
          (tId && row.tutorId === tId) ||
          (grp._id && row.groupId === grp._id.toString()),
      );
      if (alreadyIncluded) continue;

      const groupStudents: ManualAssignmentStudentInfo[] = (
        grp.students || []
      ).map((stu: any) => {
        const sId = (stu._id || stu).toString();
        assignedStudentIds.add(sId);
        return {
          _id: sId,
          name: stu.user?.name || stu.name || "Unknown Student",
          email: stu.user?.email || stu.email || "N/A",
          gender: stu.gender || "N/A",
          program: stu.program || "quran",
          preferredTime: stu.preferredTime,
          currentMemorizationLabel: formatStudentProgressLabel(stu),
        };
      });

      const tutorDoc = grp.tutor || {};
      const startSurah = tutorDoc.memorizationRange?.start?.surah || "";
      const startAyah = tutorDoc.memorizationRange?.start?.ayah;
      const endSurah = tutorDoc.memorizationRange?.end?.surah || "";
      const endAyah = tutorDoc.memorizationRange?.end?.ayah;

      const surahFrom = startSurah
        ? `${startSurah}${startAyah ? ` (${startAyah})` : ""}`
        : "Not set";
      const surahTo = endSurah
        ? `${endSurah}${endAyah ? ` (${endAyah})` : ""}`
        : "Not set";

      tutorRows.push({
        tutorId: tId || "",
        groupId: grp._id.toString(),
        groupName: grp.name || `Group ${grp._id.toString().slice(-4)}`,
        name: tutorDoc.user?.name || tutorDoc.name || "Unnamed Tutor",
        email: tutorDoc.user?.email || "N/A",
        gender: tutorDoc.gender || "N/A",
        surahFrom,
        surahTo,
        memorizationRangeLabel: `${surahFrom} → ${surahTo}`,
        assignedCount: groupStudents.length,
        maxCapacity:
          grp.rules?.maxCapacity ??
          tutorDoc.maximumStudents ??
          DEFAULT_CAPACITY,
        schedulesSummary:
          grp.schedules && grp.schedules.length > 0
            ? grp.schedules
                .map((s: any) => {
                  const day = s.dayOfWeek || s.day || "";
                  const time =
                    s.startTime !== undefined
                      ? formatTimeCategory(s.startTime)
                      : "";
                  return `${day}${time ? ` (${time})` : ""}`;
                })
                .filter(Boolean)
                .join(", ")
            : "No schedule set",
        assignedStudents: groupStudents,
      });
    }

    const unassignedStudents: ManualAssignmentStudentInfo[] = (
      studentsRaw as any[]
    )
      .filter((stu) => {
        const sId = stu._id.toString();
        return !assignedStudentIds.has(sId) && !stu.tutor;
      })
      .map((stu) => ({
        _id: stu._id.toString(),
        name: stu.user?.name || "Unnamed Student",
        email: stu.user?.email || "N/A",
        gender: stu.gender || "N/A",
        program: stu.program || "quran",
        preferredTime: stu.preferredTime,
        currentMemorizationLabel: formatStudentProgressLabel(stu),
      }));

    return {
      success: true,
      data: JSON.parse(
        JSON.stringify({
          tutors: tutorRows,
          unassignedStudents,
          totalStudentsCount: studentsRaw.length,
        }),
      ),
    };
  } catch (error: any) {
    console.error("Error in getManualBulkAssignmentData:", error);
    return {
      success: false,
      message: error.message || "Failed to load bulk assignment data.",
    };
  }
}

export async function assignStudentToTutor(
  studentId: string,
  tutorGroupId: string,
): Promise<ActionResult> {
  let session: mongoose.ClientSession | null = null;

  try {
    await connectDB();

    const [tutorGroup, student] = await Promise.all([
      TutorGroup.findById(tutorGroupId).populate({
        path: "tutor",
        populate: { path: "user", select: "name email program" },
      }),
      Student.findById(studentId).populate({
        path: "user",
        select: "name email program",
      }),
    ]);

    if (!tutorGroup) {
      return { success: false, message: "Tutor group not found." };
    }

    if (!tutorGroup.isActive) {
      return {
        success: false,
        message: "This tutor group is currently inactive.",
      };
    }

    if (!student) {
      return { success: false, message: "Student record not found." };
    }

    const isAlreadyAssigned = tutorGroup.students.some(
      (id: any) => id.toString() === studentId,
    );
    if (isAlreadyAssigned) {
      return {
        success: false,
        message: "Student is already assigned to this group.",
      };
    }

    const currentCount = tutorGroup.students.length;
    const maxCapacity = tutorGroup.rules?.maxCapacity ?? DEFAULT_CAPACITY;
    const isSameProgram =
      (tutorGroup.tutor as any)?.user?.program ===
      (student?.user as any)?.program;

    if (currentCount >= maxCapacity) {
      return {
        success: false,
        message: `Group capacity limit reached (${currentCount}/${maxCapacity}).`,
      };
    }

    if (tutorGroup.rules?.femaleOnly) {
      const isFemale = student.gender?.toLowerCase() === "female";
      if (!isFemale) {
        return {
          success: false,
          message:
            "Validation failed: This group is restricted to female students only.",
        };
      }
    }

    const groupRange = tutorGroup.rules?.memorizationRange;
    const studentJuz = Number(student.currentMemorization?.juz);

    if (groupRange?.start?.juz && groupRange?.end?.juz && studentJuz) {
      const minJuz = Math.min(groupRange.start.juz, groupRange.end.juz);
      const maxJuz = Math.max(groupRange.start.juz, groupRange.end.juz);

      if (studentJuz < minJuz || studentJuz > maxJuz) {
        return {
          success: false,
          message: `Validation failed: Student's memorization level (Juz ${studentJuz}) falls outside the group's range (Juz ${minJuz}–${maxJuz}).`,
        };
      }
    }

    session = await mongoose.startSession();
    session.startTransaction();

    await TutorGroup.updateMany(
      { students: studentId },
      { $pull: { students: studentId } },
      { session },
    );

    const updatedGroup = await TutorGroup.findOneAndUpdate(
      {
        _id: tutorGroupId,
        $expr: { $lt: [{ $size: "$students" }, maxCapacity] },
      },
      {
        $addToSet: { students: studentId },
      },
      { new: true, session },
    );

    if (!updatedGroup) {
      await session.abortTransaction();
      return {
        success: false,
        message:
          "Assignment failed due to a concurrent update or capacity limit reached.",
      };
    }

    await Student.updateOne(
      { _id: studentId },
      { $set: { tutor: updatedGroup.tutor } },
      { session },
    );

    await session.commitTransaction();

    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/assignments");

    return {
      success: true,
      message: "Student successfully reassigned to tutor group.",
    };
  } catch (error: any) {
    if (session && session.inTransaction()) {
      await session.abortTransaction();
    }
    console.error("Error in assignStudentToTutor:", error);
    return {
      success: false,
      message:
        error.message || "An unexpected error occurred during assignment.",
    };
  } finally {
    if (session) {
      await session.endSession();
    }
  }
}

export async function assignStudentsToTutor(
  studentIds: string[],
  tutorGroupId: string,
): Promise<BulkActionResult> {
  try {
    await connectDB();

    if (!studentIds || studentIds.length === 0) {
      return {
        success: false,
        message: "No student IDs provided for assignment.",
        summary: {
          totalRequested: 0,
          assignedCount: 0,
          failedCount: 0,
          results: [],
        },
      };
    }

    let tutorGroup = await TutorGroup.findById(tutorGroupId);

    // If a tutorId was passed instead of a TutorGroup _id, find or create their active group
    if (!tutorGroup && mongoose.Types.ObjectId.isValid(tutorGroupId)) {
      tutorGroup = await TutorGroup.findOne({
        tutor: tutorGroupId,
        isActive: { $ne: false },
      });

      if (!tutorGroup) {
        const tutorDoc = await Tutor.findById(tutorGroupId);
        if (tutorDoc) {
          tutorGroup = await TutorGroup.create({
            tutor: tutorDoc._id,
            students: [],
            schedules: [],
            isActive: true,
            rules: {
              femaleOnly: tutorDoc.gender === "female",
              maxCapacity: tutorDoc.maximumStudents ?? DEFAULT_CAPACITY,
            },
          });
        }
      }
    }

    if (!tutorGroup) {
      return {
        success: false,
        message: "Tutor group not found.",
        summary: {
          totalRequested: studentIds.length,
          assignedCount: 0,
          failedCount: studentIds.length,
          results: [],
        },
      };
    }

    if (!tutorGroup.isActive) {
      return {
        success: false,
        message: "This tutor group is currently inactive.",
        summary: {
          totalRequested: studentIds.length,
          assignedCount: 0,
          failedCount: studentIds.length,
          results: [],
        },
      };
    }

    const targetGroupId = tutorGroup._id;
    const rules: ITutorGroupRules = tutorGroup.rules;
    const maxCapacity: number = rules?.maxCapacity ?? DEFAULT_CAPACITY;
    const isFemaleOnly = rules?.femaleOnly ?? false;
    const groupRange = rules?.memorizationRange;

    const currentlyAssignedIds = new Set<string>(
      tutorGroup.students.map((id) => id.toString()),
    );

    if (currentlyAssignedIds.size >= maxCapacity) {
      return {
        success: false,
        message: `Group is already at full capacity (${currentlyAssignedIds.size}/${maxCapacity}).`,
        summary: {
          totalRequested: studentIds.length,
          assignedCount: 0,
          failedCount: studentIds.length,
          results: studentIds.map((id) => ({
            studentId: id,
            assigned: false,
            reason: `Group is already full (${currentlyAssignedIds.size}/${maxCapacity}).`,
          })),
        },
      };
    }

    const students = await Student.find({ _id: { $in: studentIds } }).lean();
    const studentMap = new Map<string, any>(
      students.map((std: any) => [std._id.toString(), std]),
    );

    const assignmentResults: StudentAssignmentResult[] = [];
    let assignedCount = 0;

    for (let i = 0; i < studentIds.length; i++) {
      const studentId = studentIds[i];

      if (currentlyAssignedIds.size >= maxCapacity) {
        for (let j = i; j < studentIds.length; j++) {
          assignmentResults.push({
            studentId: studentIds[j],
            assigned: false,
            reason: `Group reached max capacity limit (${currentlyAssignedIds.size}/${maxCapacity}).`,
          });
        }
        break;
      }

      const student = studentMap.get(studentId);

      if (!student) {
        assignmentResults.push({
          studentId,
          assigned: false,
          reason: "Student record not found.",
        });
        continue;
      }

      if (currentlyAssignedIds.has(studentId)) {
        assignmentResults.push({
          studentId,
          assigned: false,
          reason: "Student is already in this group.",
        });
        continue;
      }

      if (isFemaleOnly && student.gender?.toLowerCase() !== "female") {
        assignmentResults.push({
          studentId,
          assigned: false,
          reason: "Failed rule: Group is restricted to female students only.",
        });
        continue;
      }

      const studentJuz = student.currentMemorization?.juz;

      if (groupRange?.start?.juz && groupRange?.end?.juz && studentJuz) {
        const minJuz = Math.min(groupRange.start.juz, groupRange.end.juz);
        const maxJuz = Math.max(groupRange.start.juz, groupRange.end.juz);

        if (studentJuz < minJuz || studentJuz > maxJuz) {
          assignmentResults.push({
            studentId,
            assigned: false,
            reason: `Failed rule: Student's memorization level (Juz ${studentJuz}) is outside allowed range (Juz ${minJuz}–${maxJuz}).`,
          });
          continue;
        }
      }

      const updatedGroup = await TutorGroup.findOneAndUpdate(
        {
          _id: targetGroupId,
          students: { $ne: studentId },
          $expr: { $lt: [{ $size: "$students" }, maxCapacity] },
        },
        {
          $addToSet: { students: studentId },
        },
        { new: true },
      );

      if (updatedGroup) {
        currentlyAssignedIds.add(studentId);
        assignedCount++;
        assignmentResults.push({
          studentId,
          assigned: true,
        });

        await Student.updateOne(
          { _id: studentId },
          { $set: { tutor: updatedGroup.tutor } },
        );
      } else {
        assignmentResults.push({
          studentId,
          assigned: false,
          reason:
            "Atomic update failed (concurrent update or capacity reached).",
        });
      }
    }

    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/assignments");

    return {
      success: assignedCount > 0,
      message: `Successfully assigned ${assignedCount} of ${studentIds.length} requested student(s).`,
      summary: {
        totalRequested: studentIds.length,
        assignedCount,
        failedCount: studentIds.length - assignedCount,
        results: assignmentResults,
      },
    };
  } catch (error: any) {
    console.error("Error in assignStudentsToTutor:", error);
    return {
      success: false,
      message:
        error.message || "An unexpected error occurred during bulk assignment.",
      summary: {
        totalRequested: studentIds.length,
        assignedCount: 0,
        failedCount: studentIds.length,
        results: [],
      },
    };
  }
}

export async function autoAssignStudentsToTutorGroups(
  studentIds: string[],
): Promise<AutoAssignActionResult> {
  try {
    await connectDB();

    if (!studentIds || studentIds.length === 0) {
      return {
        success: false,
        message: "No student IDs provided for assignment.",
        summary: {
          totalRequested: 0,
          assignedCount: 0,
          unassignedCount: 0,
          results: [],
        },
      };
    }

    const students = await Student.find({ _id: { $in: studentIds } })
      .populate("user", "name email program")
      .lean();

    if (students.length === 0) {
      return {
        success: false,
        message: "No valid student records found for the provided IDs.",
        summary: {
          totalRequested: studentIds.length,
          assignedCount: 0,
          unassignedCount: studentIds.length,
          results: [],
        },
      };
    }

    const activeGroups = await TutorGroup.find({ isActive: true })
      .populate("schedules")
      .populate({
        path: "tutor",
        populate: { path: "user", select: "name email program" },
      })
      .lean();

    if (activeGroups.length === 0) {
      return {
        success: false,
        message: "No active tutor groups available for assignment.",
        summary: {
          totalRequested: studentIds.length,
          assignedCount: 0,
          unassignedCount: studentIds.length,
          results: [],
        },
      };
    }

    const groupStateMap = new Map<
      string,
      {
        doc: any;
        studentsSet: Set<string>;
        maxCapacity: number;
        femaleOnly: boolean;
        memorizationRange?: any;
        schedules: any[];
        program?: string;
      }
    >();

    for (const group of activeGroups) {
      const maxCapacity = group.rules?.maxCapacity ?? DEFAULT_CAPACITY;
      const currentStudents = (group.students || []).map((id: any) =>
        id.toString(),
      );

      if (currentStudents.length < maxCapacity) {
        groupStateMap.set(group._id.toString(), {
          doc: group,
          studentsSet: new Set(currentStudents),
          maxCapacity,
          femaleOnly: group.rules?.femaleOnly ?? false,
          memorizationRange: group.rules?.memorizationRange,
          schedules: (group as any).schedules || [],
          program: (group as any).tutor?.user?.program,
        });
      }
    }

    const results: AutoAssignStudentResult[] = [];
    let assignedCount = 0;

    const getTimeCategory = (
      startTime: number,
    ): "morning" | "afternoon" | "night" => {
      if (startTime >= 0 && startTime < 720) return "morning";
      if (startTime >= 720 && startTime < 1020) return "afternoon";
      return "night";
    };

    const evaluateScheduleMatch = (
      preferredTime: "morning" | "afternoon" | "night" | undefined,
      schedules: any[] = [],
    ) => {
      if (!preferredTime || schedules.length === 0) {
        return { isMajority: true, matchRatio: 1 };
      }

      const matchCount = schedules.reduce((acc, sched) => {
        if (sched?.startTime !== undefined) {
          const category = getTimeCategory(sched.startTime);
          if (category === preferredTime.toLowerCase()) {
            return acc + 1;
          }
        }
        return acc;
      }, 0);

      const matchRatio = matchCount / schedules.length;
      return {
        isMajority: matchRatio > 0.5,
        matchRatio,
      };
    };

    const getRuleComplexityScore = (groupState: any) => {
      let score = 0;
      if (groupState.femaleOnly) score += 1;
      if (
        groupState.memorizationRange?.start?.juz &&
        groupState.memorizationRange?.end?.juz
      ) {
        score += 1;
      }
      if (groupState.schedules && groupState.schedules.length > 0) {
        score += 1;
      }
      return score;
    };

    const matchesMemorizationRange = (
      studentJuz: number | undefined,
      groupRange: any,
    ) => {
      if (!groupRange?.start?.juz || !groupRange?.end?.juz || !studentJuz) {
        return true;
      }
      const minJuz = Math.min(groupRange.start.juz, groupRange.end.juz);
      const maxJuz = Math.max(groupRange.start.juz, groupRange.end.juz);
      return studentJuz >= minJuz && studentJuz <= maxJuz;
    };

    for (const studentId of studentIds) {
      const student = students.find((s: any) => s._id.toString() === studentId);

      if (!student) {
        results.push({
          studentId,
          assigned: false,
          reason: "Student record not found.",
        });
        continue;
      }

      const isFemale = student.gender?.toLowerCase() === "female";
      const studentJuz = Number(student.currentMemorization?.juz);
      const studentProgram = (student.user as any)?.program;
      const preferredTime = student.preferredTime as
        | "morning"
        | "afternoon"
        | "night"
        | undefined;

      const eligibleGroups: Array<{ groupId: string; score: number }> = [];
      const rejectionReasons: string[] = [];

      for (const [groupId, groupState] of groupStateMap.entries()) {
        const availableSlots =
          groupState.maxCapacity - groupState.studentsSet.size;

        if (availableSlots <= 0) {
          rejectionReasons.push(
            `Group ${groupId}: Reached maximum capacity (${groupState.maxCapacity}).`,
          );
          continue;
        }

        if (groupState.studentsSet.has(studentId)) {
          rejectionReasons.push(
            `Group ${groupId}: Student is already enrolled.`,
          );
          continue;
        }

        if (groupState.femaleOnly && !isFemale) {
          rejectionReasons.push(
            `Group ${groupId}: Restricted to female students only.`,
          );
          continue;
        }

        if (groupState.program !== studentProgram) {
          rejectionReasons.push(
            `Group ${groupId}: Program mismatch (group: ${groupState.program ?? "N/A"}, student: ${studentProgram ?? "N/A"}).`,
          );
          continue;
        }

        if (
          !matchesMemorizationRange(studentJuz, groupState.memorizationRange)
        ) {
          rejectionReasons.push(
            `Group ${groupId}: Student Juz level (${studentJuz || "N/A"}) outside required range.`,
          );
          continue;
        }

        const { isMajority, matchRatio } = evaluateScheduleMatch(
          preferredTime,
          groupState.schedules,
        );

        if (!isMajority) {
          rejectionReasons.push(
            `Group ${groupId}: Schedules do not mostly match student's preferred time (${preferredTime}). Match ratio: ${Math.round(matchRatio * 100)}%.`,
          );
          continue;
        }

        let priorityScore = 0;

        if (isFemale && groupState.femaleOnly) {
          priorityScore += 1000;
        }

        priorityScore += Math.round(matchRatio * 500);
        priorityScore += availableSlots * 10;
        priorityScore -= getRuleComplexityScore(groupState) * 5;

        eligibleGroups.push({ groupId, score: priorityScore });
      }

      if (eligibleGroups.length === 0) {
        const summaryReason =
          rejectionReasons.length > 0
            ? `No matching group found. Failures: [${rejectionReasons.join(" | ")}]`
            : "No active or non-full tutor groups available.";

        results.push({
          studentId,
          studentName: (student.user as IUser)?.name ?? "N/A",
          assigned: false,
          reason: summaryReason,
        });
        continue;
      }

      eligibleGroups.sort((a, b) => b.score - a.score);

      const targetGroupId = eligibleGroups[0].groupId;
      const targetGroupState = groupStateMap.get(targetGroupId)!;

      const updatedGroup = await TutorGroup.findOneAndUpdate(
        {
          _id: targetGroupId,
          students: { $ne: studentId },
          $expr: {
            $lt: [{ $size: "$students" }, targetGroupState.maxCapacity],
          },
        },
        {
          $addToSet: { students: studentId },
        },
        { new: true },
      );

      if (updatedGroup) {
        targetGroupState.studentsSet.add(studentId);
        assignedCount++;

        results.push({
          studentId,
          studentName: (student.user as IUser)?.name ?? "N/A",
          assigned: true,
          assignedGroupId: targetGroupId,
        });

        if (targetGroupState.studentsSet.size >= targetGroupState.maxCapacity) {
          groupStateMap.delete(targetGroupId);
        }

        await Student.updateOne(
          { _id: studentId },
          { $set: { tutor: updatedGroup.tutor } },
        );
      } else {
        results.push({
          studentId,
          studentName: (student.user as IUser)?.name ?? "N/A",
          assigned: false,
          reason:
            "Atomic database update failed due to concurrent modification.",
        });
      }
    }

    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/assignments");

    const summary = {
      totalRequested: studentIds.length,
      assignedCount,
      unassignedCount: studentIds.length - assignedCount,
      results,
    };

    return {
      success: assignedCount > 0,
      message: `Successfully auto-assigned ${assignedCount} of ${studentIds.length} requested student(s).`,
      summary,
    };
  } catch (error: any) {
    console.error("Error in autoAssignStudentsToTutorGroups:", error);
    return {
      success: false,
      message:
        error.message || "An unexpected error occurred during auto-assignment.",
      summary: {
        totalRequested: studentIds.length,
        assignedCount: 0,
        unassignedCount: studentIds.length,
        results: [],
      },
    };
  }
}

export async function getTutorGroupAssignmentsTable(): Promise<{
  success: boolean;
  data: AssignmentTableRow[];
  message?: string;
}> {
  try {
    await connectDB();

    const groups = await TutorGroup.find({
      students: { $exists: true, $not: { $size: 0 } },
    })
      .populate({
        path: "tutor",
        populate: { path: "user", select: "name email program" },
      })
      .populate({
        path: "students",
        populate: { path: "user", select: "name email" },
      })
      .populate({
        path: "schedules",
        model: Schedule,
      })
      .sort({ createdAt: -1 })
      .lean();

    const formattedData: AssignmentTableRow[] = groups.map((group: any) => {
      const tutorName =
        group.tutor?.user?.name || group.tutor?.name || "Unassigned";
      const tutorEmail = group.tutor?.user?.email || "N/A";
      const program = group.tutor?.user?.program;
      const maxCapacity = group.rules?.maxCapacity ?? DEFAULT_CAPACITY;
      const currentCount = group.students?.length || 0;
      const capacity = `${currentCount} / ${maxCapacity}`;

      const schedulesSummary =
        group.schedules && group.schedules.length > 0
          ? group.schedules
              .map((s: any) => {
                const day = s.dayOfWeek || s.day || "";
                const time =
                  s.startTime !== undefined
                    ? formatTimeCategory(s.startTime)
                    : "";
                return `${day}${time ? ` (${time})` : ""}`;
              })
              .filter(Boolean)
              .join(", ")
          : "No schedule set";

      const students = (group.students || []).map((student: any) => ({
        id: student._id.toString(),
        name: student.user?.name || "Unknown",
        email: student.user?.email || "N/A",
        gender: student.gender || "N/A",
        juz: student.currentMemorization?.juz,
        preferredTime: student.preferredTime,
      }));

      return {
        groupId: group._id.toString(),
        groupName: group.name || `Group ${group._id.toString().slice(-4)}`,
        tutorName,
        tutorEmail,
        capacity,
        schedulesSummary,
        students,
        program,
      };
    });

    return {
      success: true,
      data: formattedData,
    };
  } catch (error: any) {
    console.error("Error fetching tutor group assignments table:", error);
    return {
      success: false,
      data: [],
      message: error.message || "Failed to retrieve assignment data.",
    };
  }
}
