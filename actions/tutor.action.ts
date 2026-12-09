"use server";

import { revalidatePath } from "next/cache";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Tutor, { ITutorMemorizationRange } from "@/models/tutor.model";
import Schedule, {
    DayOfWeek,
    ScheduleMode,
    IScheduleDocument,
} from "@/models/schedule.model";
import { getSession } from "./user.action";
import Student from "@/models/student.model";
import { timeStringToMinutes } from "@/lib/time";
import TutorGroup from "@/models/tutorGroup.model";

export interface CompleteTutorOnboardingInput {
    userId: string;
    gender: "male" | "female";
    maximumStudents?: number;
    memorizationRange: ITutorMemorizationRange;
    schedules: CreateScheduleInput[];
}

export interface UpdateScheduleInput {
    scheduleId: string;
    dayOfWeek:
        | "monday"
        | "tuesday"
        | "wednesday"
        | "thursday"
        | "friday"
        | "saturday"
        | "sunday";
    startTime: number; // in minutes
    endTime: number; // in minutes
    googleMeetLink?: string;
    mode?: "online" | "physical";
    maxCapacity?: number;
}

export interface CreateScheduleInput {
    tutorId?: string;
    dayOfWeek: DayOfWeek;
    startTime?: number;
    endTime?: number;
    startTimeStr: string;
    endTimeStr: string;
    mode?: ScheduleMode;
    googleMeetLink?: string;
    maxCapacity?: number;
}

export async function completeTutorOnboarding(
    data: CompleteTutorOnboardingInput
) {
    try {
        await connectDB();

        const currentUser = await getSession();
        if (!currentUser) {
            return { success: false, message: "Unauthorized" };
        }

        const userId = currentUser.id || currentUser.userId || data.userId;
        if (!userId) {
            return { success: false, message: "User ID is required." };
        }

        const startSurah = data.memorizationRange?.start?.surah?.trim();
        const startAyah = Number(data.memorizationRange?.start?.ayah);
        const endSurah = data.memorizationRange?.end?.surah?.trim();
        const endAyah = Number(data.memorizationRange?.end?.ayah);

        if (!startSurah || !endSurah || !startAyah || startAyah < 1 || !endAyah || endAyah < 1) {
            return {
                success: false,
                message: "Please provide a valid start and end Surah and Ayah for your memorization range.",
            };
        }

        const formattedRange: ITutorMemorizationRange = {
            start: { surah: startSurah, ayah: startAyah },
            end: { surah: endSurah, ayah: endAyah },
        };

        const userObjectId = new mongoose.Types.ObjectId(userId);
        const maxStudents = data.maximumStudents ?? 5;

        const tutor = await Tutor.findOneAndUpdate(
            { user: userObjectId },
            {
                $set: {
                    gender: data.gender,
                    maximumStudents: maxStudents,
                    memorizationRange: formattedRange,
                },
                $setOnInsert: {
                    user: userObjectId,
                },
            },
            {
                upsert: true,
                new: true,
                setDefaultsOnInsert: true,
            }
        );

        // Create schedules
        const formattedSchedules = data.schedules.map((schedule) => ({
            ...schedule,
            tutor: tutor._id,
            startTime: timeStringToMinutes(schedule.startTimeStr),
            endTime: timeStringToMinutes(schedule.endTimeStr),
        }));

        const createdSchedules = await Schedule.insertMany(formattedSchedules);

        // Create TutorGroup
        const scheduleIds = createdSchedules.map((s) => s._id);

        await TutorGroup.create({
            tutor: tutor._id,
            schedules: scheduleIds,
            rules: {
                femaleOnly: data.gender === "female",
                maxCapacity: maxStudents,
            },
        });

        revalidatePath("/dashboard");
        return { success: true, tutorId: tutor._id.toString() };
    } catch (error: any) {
        return {
            success: false,
            message: error.message || "Failed to create tutor profile.",
        };
    }
}

export async function createSchedule(data: CreateScheduleInput) {
    const currentUser = await getSession();
    if (!currentUser) {
        return { success: false, error: "Unauthorized" };
    }

    if (data.startTimeStr && data.endTimeStr) {
        data.startTime = timeStringToMinutes(data.startTimeStr);
        data.endTime = timeStringToMinutes(data.endTimeStr);
    }

    if (
        data.startTime == null ||
        data.endTime == null ||
        data.startTime >= data.endTime
    ) {
        return { success: false, error: "Invalid time range" };
    }

    await connectDB();

    let tutorId: string;

    // Case 1: Logged in user is a Tutor -> force own ID
    if (currentUser.role === "tutor") {
        const tutor = await Tutor.findOne({ user: currentUser.id });
        if (!tutor) return { success: false, error: "Tutor profile not found" };
        tutorId = tutor._id.toString();
    }
    // Case 2: Logged in user is Admin -> use data.tutorId
    else if (currentUser.role === "admin") {
        if (!data.tutorId) {
            return { success: false, error: "tutorId is required for admin" };
        }
        const tutorExists = await Tutor.findById(data.tutorId);
        if (!tutorExists)
            return { success: false, error: "Target tutor not found" };
        tutorId = tutorExists._id.toString();
    } else {
        return {
            success: false,
            error: "Insufficient role to create schedule",
        };
    }

    // Prevent overlapping slots
    const existingOverlap = await Schedule.findOne({
        tutor: tutorId,
        dayOfWeek: data.dayOfWeek,
        status: "active",
        startTime: { $lt: data.endTime },
        endTime: { $gt: data.startTime },
    });

    if (existingOverlap) {
        return {
            success: false,
            error: `Tutor already has an active schedule overlapping on ${data.dayOfWeek}.`,
        };
    }

    const newSchedule = await Schedule.create({
        tutor: tutorId,
        dayOfWeek: data.dayOfWeek,
        startTime: data.startTime,
        endTime: data.endTime,
        mode: data.mode || "online",
        googleMeetLink: data.googleMeetLink,
        status: "active",
    });

    const tutorGroup = await TutorGroup.findOne({ tutor: tutorId });
    if (tutorGroup) {
        tutorGroup.schedules.push(newSchedule._id);
        await tutorGroup.save();
    }

    revalidatePath("/dashboard");
    return { success: true, schedule: JSON.parse(JSON.stringify(newSchedule)) };
}

export async function updateSchedule(data: UpdateScheduleInput) {
    const session = await getSession();

    if (!session) {
        return { success: false, error: "Unauthorized" };
    }

    if (!data.scheduleId) {
        return { success: false, error: "Schedule ID is required" };
    }

    await connectDB();

    // 1. Fetch current schedule to verify existence
    const existingSchedule = await Schedule.findById(data.scheduleId);
    if (!existingSchedule) {
        return { success: false, error: "Schedule not found" };
    }

    // 2. Identify and authorize tutor ownership
    const targetTutorId = existingSchedule.tutor.toString();

    if (session.role === "tutor") {
        const tutor = await Tutor.findOne({ user: session.id });
        if (!tutor || tutor._id.toString() !== targetTutorId) {
            return {
                success: false,
                error: "Unauthorized to modify this schedule",
            };
        }
    }

    // 3. Prevent Overlapping Slots (excluding the current schedule document)
    const existingOverlap = await Schedule.findOne({
        _id: { $ne: data.scheduleId },
        tutor: targetTutorId,
        dayOfWeek: data.dayOfWeek,
        status: "active",
        $or: [
            { startTime: { $lt: data.endTime, $gte: data.startTime } },
            { endTime: { $gt: data.startTime, $lte: data.endTime } },
            {
                startTime: { $lte: data.startTime },
                endTime: { $gte: data.endTime },
            },
        ],
    });

    if (existingOverlap) {
        return {
            success: false,
            error: `Schedule overlaps with another existing slot on ${data.dayOfWeek}.`,
        };
    }

    // 4. Perform Update
    const updatedSchedule = await Schedule.findByIdAndUpdate(
        data.scheduleId,
        {
            dayOfWeek: data.dayOfWeek,
            startTime: data.startTime,
            endTime: data.endTime,
            mode: data.mode || existingSchedule.mode || "online",
            googleMeetLink:
                data.googleMeetLink ?? existingSchedule.googleMeetLink,
        },
        { new: true }
    );

    revalidatePath("/dashboard");
    return {
        success: true,
        schedule: JSON.parse(JSON.stringify(updatedSchedule)),
    };
}

export async function deleteSchedule(scheduleId: string) {
    const currentUser = await getSession();
    if (!currentUser) {
        return { success: false, error: "Unauthorized" };
    }

    if (!scheduleId) {
        return { success: false, error: "Schedule ID is required" };
    }

    await connectDB();

    const schedule = await Schedule.findById(scheduleId);
    if (!schedule) {
        return { success: false, error: "Schedule not found" };
    }

    // Permission check
    if (currentUser.role === "tutor") {
        const tutor = await Tutor.findOne({ user: currentUser.id });
        if (!tutor || tutor._id.toString() !== schedule.tutor.toString()) {
            return { success: false, error: "Not allowed to delete this schedule" };
        }
    } else if (currentUser.role !== "admin") {
        return { success: false, error: "Insufficient role" };
    }

    // 1. Remove from TutorGroup
    await TutorGroup.updateOne(
        { tutor: schedule.tutor },
        { $pull: { schedules: schedule._id } }
    );

    // 2. Delete schedule
    await Schedule.findByIdAndDelete(scheduleId);

    revalidatePath("/dashboard");
    return { success: true };
}

const DAYS_ORDER: DayOfWeek[] = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
];

export async function getNearestSchedule(): Promise<
    | { success: true; data: IScheduleDocument }
    | { success: false; error: string }
> {
    const currentUser = await getSession();
    if (!currentUser) {
        return { success: false, error: "Unauthorized access" };
    }
    await connectDB();

    let schedules: IScheduleDocument[] = [];
    if (currentUser.role === "tutor") {
        const tutor = await Tutor.findOne({ user: currentUser.id }).lean();
        if (!tutor) {
            return { success: false, error: "Tutor profile not found" };
        }
        schedules = await Schedule.find({ tutor: tutor._id })
            .populate({
                path: "tutor",
                populate: { path: "user", select: "name email" },
            })
            .lean<IScheduleDocument[]>();
    } else {
        const student = await Student.findOne({
            user: currentUser.id || currentUser.userId,
        }).lean();
        if (!student) {
            return { success: false, error: "Student profile not found" };
        }
        schedules = await Schedule.find({ students: student._id })
            .populate({
                path: "tutor",
                populate: { path: "user", select: "name email" },
            })
            .lean<IScheduleDocument[]>();
    }

    if (!schedules || schedules.length === 0) {
        return { success: false, error: "No class schedules found." };
    }

    // --- CLEAN TIMEZONE PARSING (Africa/Lagos / UTC+1) ---
    const now = new Date();

    const timeFormatter = new Intl.DateTimeFormat("en-US", {
        timeZone: "Africa/Lagos",
        hour12: false,
        weekday: "short",
        hour: "numeric",
        minute: "numeric",
    });

    const parts = timeFormatter.formatToParts(now);
    const getPart = (type: string) =>
        parts.find((p) => p.type === type)?.value || "";

    const dayMap: Record<string, number> = {
        Sun: 0,
        Mon: 1,
        Tue: 2,
        Wed: 3,
        Thu: 4,
        Fri: 5,
        Sat: 6,
    };

    const currentDayIndex: number = dayMap[getPart("weekday")];
    const currentHours: number = parseInt(getPart("hour"), 10) % 24;
    const currentMins: number = parseInt(getPart("minute"), 10);

    const currentMinutes: number = currentHours * 60 + currentMins;
    // ----------------------------------------------------

    let nearestSchedule: IScheduleDocument | null = null;
    let smallestDiff = Infinity;

    for (const schedule of schedules) {
        const scheduleDayIndex = DAYS_ORDER.indexOf(
            schedule.dayOfWeek.toLowerCase() as DayOfWeek
        );
        if (scheduleDayIndex === -1) continue;

        let dayDiff = (scheduleDayIndex - currentDayIndex + 7) % 7;
        if (dayDiff === 0 && schedule.endTime < currentMinutes) {
            dayDiff = 7;
        }

        let timeDiffInMinutes: number;
        if (dayDiff === 0) {
            if (
                currentMinutes >= schedule.startTime &&
                currentMinutes <= schedule.endTime
            ) {
                timeDiffInMinutes = 0;
            } else {
                timeDiffInMinutes = schedule.startTime - currentMinutes;
            }
        } else {
            timeDiffInMinutes =
                dayDiff * 1440 + (schedule.startTime - currentMinutes);
        }

        if (timeDiffInMinutes < smallestDiff) {
            smallestDiff = timeDiffInMinutes;
            nearestSchedule = schedule;
        }
    }

    if (!nearestSchedule) {
        return {
            success: false,
            error: "Could not find a valid upcoming schedule.",
        };
    }

    return { success: true, data: JSON.parse(JSON.stringify(nearestSchedule)) };
}

export async function activateNearestSchedule() {
    const result = await getNearestSchedule();

    if (!result.success) {
        return { success: false, error: result.error };
    }

    const nearestSchedule = result.data;

    const newStatus =
        nearestSchedule.status === "active" ? "inactive" : "active";
    const updatedSchedule = await Schedule.findByIdAndUpdate(
        nearestSchedule._id,
        { status: newStatus },
        { new: true }
    );

    revalidatePath("/dashboard");

    const isActive = newStatus === "active";
    return {
        success: true,
        isActive,
        data: JSON.parse(JSON.stringify(updatedSchedule)),
        message: isActive
            ? `Activated schedule for ${nearestSchedule.dayOfWeek}`
            : `Deactivated schedule for ${nearestSchedule.dayOfWeek}`,
    };
}

// ----------------------------------------------------------------------------
// EDIT-PROFILE ACTIONS
// ----------------------------------------------------------------------------

export type TutorProfileScheduleInput = CreateScheduleInput & { _id?: string };

export interface UpdateTutorProfileInput {
    gender: "male" | "female";
    maximumStudents?: number;
    memorizationRange: ITutorMemorizationRange;
    schedules: TutorProfileScheduleInput[];
}

export async function updateTutorProfile(data: UpdateTutorProfileInput) {
    try {
        await connectDB();

        const currentUser = await getSession();
        if (!currentUser) return { success: false, message: "Unauthorized" };

        const userObjectId = new mongoose.Types.ObjectId(
            currentUser.id || currentUser.userId
        );
        const tutor = await Tutor.findOne({ user: userObjectId });
        if (!tutor) return { success: false, message: "Tutor profile not found" };

        // --- Validate memorization range ---
        const startSurah = data.memorizationRange?.start?.surah?.trim();
        const startAyah = Number(data.memorizationRange?.start?.ayah);
        const endSurah = data.memorizationRange?.end?.surah?.trim();
        const endAyah = Number(data.memorizationRange?.end?.ayah);

        if (
            !startSurah || !endSurah ||
            !startAyah || startAyah < 1 ||
            !endAyah || endAyah < 1
        ) {
            return {
                success: false,
                message: "Please provide a valid start and end Surah and Ayah.",
            };
        }

        const maxStudents = data.maximumStudents ?? 5;

        // --- Update tutor core fields ---
        tutor.gender = data.gender;
        tutor.maximumStudents = maxStudents;
        tutor.memorizationRange = {
            start: { surah: startSurah, ayah: startAyah },
            end: { surah: endSurah, ayah: endAyah },
        };
        await tutor.save();

        // --- Reconcile schedules ---
        const existingSchedules = await Schedule.find({ tutor: tutor._id });
        const incomingIds = new Set(
            data.schedules.map((s) => s._id).filter(Boolean).map(String)
        );

        const toDelete = existingSchedules.filter(
            (s) => !incomingIds.has(String(s._id))
        );
        if (toDelete.length > 0) {
            await Schedule.deleteMany({ _id: { $in: toDelete.map((s) => s._id) } });
        }

        const finalScheduleIds: mongoose.Types.ObjectId[] = [];

        for (const schedule of data.schedules) {
            const startTime = timeStringToMinutes(schedule.startTimeStr);
            const endTime = timeStringToMinutes(schedule.endTimeStr);

            if (startTime >= endTime) {
                return {
                    success: false,
                    message: `Invalid time range on ${schedule.dayOfWeek} (start must be before end).`,
                };
            }

            if (schedule._id) {
                const updated = await Schedule.findByIdAndUpdate(
                    schedule._id,
                    {
                        dayOfWeek: schedule.dayOfWeek,
                        startTime,
                        endTime,
                        mode: schedule.mode || "online",
                        googleMeetLink: schedule.googleMeetLink,
                    },
                    { new: true }
                );
                if (updated) finalScheduleIds.push(updated._id);
            } else {
                const created = await Schedule.create({
                    tutor: tutor._id,
                    dayOfWeek: schedule.dayOfWeek,
                    startTime,
                    endTime,
                    mode: schedule.mode || "online",
                    googleMeetLink: schedule.googleMeetLink,
                    status: "active",
                });
                finalScheduleIds.push(created._id);
            }
        }

        // --- Upsert TutorGroup ---
        const tutorGroup = await TutorGroup.findOne({ tutor: tutor._id });
        if (tutorGroup) {
            tutorGroup.schedules = finalScheduleIds;
            tutorGroup.rules = {
                femaleOnly: data.gender === "female",
                maxCapacity: maxStudents,
            };
            await tutorGroup.save();
        } else {
            await TutorGroup.create({
                tutor: tutor._id,
                schedules: finalScheduleIds,
                rules: {
                    femaleOnly: data.gender === "female",
                    maxCapacity: maxStudents,
                },
            });
        }

        revalidatePath("/dashboard");
        revalidatePath("/profile/edit");
        return { success: true, tutorId: tutor._id.toString() };
    } catch (error: any) {
        console.error("Error updating tutor profile:", error);
        return {
            success: false,
            message: error.message || "Failed to update tutor profile.",
        };
    }
}