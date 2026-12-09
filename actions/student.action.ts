"use server";

import { revalidatePath } from "next/cache";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Student from "@/models/student.model";
import { getSession } from "./user.action";
import Goal, { IGoal } from "@/models/goal.model";
import User from "@/models/user.model";
import { QURAN_SURAHS } from "@/lib/surah";
import { getMemorizationPosition, MemorizationPosition } from "@/lib/quran";
import { NuruAlBayanPosition } from "@/app/onboarding/BeginnerOnboarding";


export interface CompleteStudentOnboardingInput {
    userId: string;
    gender: "male" | "female";
    matricNumber?: string;
    faculty?: string;
    department?: string;
    level?: number;
    currentMemorization?: MemorizationPosition
    expectedMemorization?: MemorizationPosition;
}

// Global mushaf ordinal (ayah count from the start of the Qur'an) for a position,
// derived from the local surah table. Used to count the verses between two positions.
function verseOrdinal(pos?: MemorizationPosition): number {
    if (!pos?.surah || !pos.aayah) return 0;
    const surah = QURAN_SURAHS.find(
        (s) => s.name.toLowerCase() === pos.surah!.trim().toLowerCase()
    );
    if (!surah) return 0;
    const versesBefore = QURAN_SURAHS
        .filter((s) => s.number < surah.number)
        .reduce((sum, s) => sum + s.totalAayahs, 0);
    return versesBefore + Number(pos.aayah);
}


export async function completeStudentOnboarding(data: CompleteStudentOnboardingInput) {
    try {
        await connectDB();

        // 1. Authenticate & Verify User Session
        const currentUser = await getSession();
        if (!currentUser) {
            return { success: false, message: "Unauthorized request." };
        }

        const { id: userId } = currentUser;
        const userObjectId = new mongoose.Types.ObjectId(userId);

        // 2. Check for Existing Student
        const existingStudent = await Student.findOne({ user: userObjectId });
        if (existingStudent) {
            return { success: false, message: "Student profile already exists for this user." };
        }

        // Default fallback values for Quranic position if left empty
        const defaultPosition: MemorizationPosition = {
            surah: "Al-Fatiha",
            aayah: 1,
            juz: 1,
            page: 1,
        };

        const currentMemorization = data.currentMemorization || defaultPosition;
        const targetMemorization = data.expectedMemorization || defaultPosition;

        // 3. Create Student Profile
        const newStudent = await Student.create({
            user: userObjectId,
            gender: data.gender,
            matricNumber: data.matricNumber?.trim() || undefined,
            faculty: data.faculty,
            department: data.department,
            level: data.level ? Number(data.level) : undefined,
            currentMemorization,
            status: "active",
        });

        // 4. Measure the distance between the current and target positions.
        //    verses: counted locally from the surah table (surah + aayah).
        //    pages:  taken from quran.foundation's page numbers for each position.
        const targetVerses = Math.abs(
            verseOrdinal(targetMemorization) - verseOrdinal(currentMemorization)
        );

        let targetPages = 0;
        try {
            const [currentPos, targetPos] = await Promise.all([
                getMemorizationPosition(
                    currentMemorization.surah ?? defaultPosition.surah!,
                    Number(currentMemorization.aayah ?? defaultPosition.aayah!)
                ),
                getMemorizationPosition(
                    targetMemorization.surah ?? defaultPosition.surah!,
                    Number(targetMemorization.aayah ?? defaultPosition.aayah!)
                ),
            ]);
            targetPages = Math.abs((Number(targetPos.page) ?? 0) - (Number(currentPos.page) ?? 0));
        } catch (error) {
            console.error("QF page lookup failed; leaving targetPages at 0:", error);
        }

        // 5. Create Initial Semester Goal
        const newGoal = await Goal.create({
            student: newStudent._id,
            semester: "Harmattan",
            type: "memorization",
            title: `${currentUser.name}'s Quran Memorization Goal`,
            start: currentMemorization,
            current: currentMemorization,
            target: targetMemorization,
            targetPages,
            targetVerses,
        });

        // 6. Update User Onboarding Status
        await User.findByIdAndUpdate(userObjectId, {
            role: "student",
            isOnboarded: true,
        });

        revalidatePath("/dashboard");
        return {
            success: true,
            studentId: String(newStudent._id),
            goalId: String(newGoal._id),
        };
    } catch (error: any) {
        console.error("Error completing student onboarding:", error);
        return {
            success: false,
            message: error.message || "Failed to create student profile.",
        };
    }
}

/**
 * Client-callable lookup used by the onboarding form: resolve the authoritative
 * juz + page for a surah name + aayah number from the QF Content API, so those
 * fields can be auto-filled (and locked) once the student picks a surah + aayah.
 */
export async function lookupMemorizationPosition(surah: string, aayah: number) {
    try {
        const pos = await getMemorizationPosition(surah, aayah);
        return { success: true as const, juz: pos.juz, page: pos.page };
    } catch (error: any) {
        console.error("QF position lookup failed:", error);
        return {
            success: false as const,
            message: error?.message || "Failed to look up position.",
        };
    }
}


export interface CompleteBeginnerOnboardingInput {
    userId: string;
    gender: "male" | "female";
    matricNumber?: string;
    faculty?: string;
    department?: string;
    level?: number;
    currentPosition?: NuruAlBayanPosition;
    expectedPosition?: NuruAlBayanPosition;
}

export async function completeBeginnerOnboarding(
    data: CompleteBeginnerOnboardingInput
) {
    try {
        await connectDB();

        // 1. Authenticate & Verify User Session
        const currentUser = await getSession();
        if (!currentUser) {
            return { success: false, message: "Unauthorized request." };
        }

        const { id: userId } = currentUser;
        const userObjectId = new mongoose.Types.ObjectId(userId);

        // 2. Check for Existing Student
        const existingStudent = await Student.findOne({ user: userObjectId });
        if (existingStudent) {
            return {
                success: false,
                message: "Student profile already exists for this user.",
            };
        }

        // Default fallback position for Nur Al-Bayan (Index 1, Alphabet, Page 2)
        const defaultPosition: NuruAlBayanPosition = {
            index: 1,
            section: "المقدمة (Introduction & Alphabet)",
            chapter: "الحروف الهجائية (Arabic Alphabet - Names & Shapes)",
            page: 2,
        };

        const currentPosition = data.currentPosition || defaultPosition;
        const targetPosition = data.expectedPosition || defaultPosition;

        // 3. Create Student Profile
        const newStudent = await Student.create({
            user: userObjectId,
            gender: data.gender,
            matricNumber: data.matricNumber?.trim() || undefined,
            faculty: data.faculty,
            department: data.department,
            level: data.level ? Number(data.level) : undefined,
            currentPosition,
            program: "beginner",
            status: "active",
        });

        // 4. Calculate Distance Metrics
        // Target chapters = total number of topics/units to cover
        const targetChapters = Math.abs(
            (targetPosition.index ?? 1) - (currentPosition.index ?? 1)
        );

        // Target pages = total pages in Nur Al-Bayan book to traverse
        const targetPages = Math.abs(
            (targetPosition.page ?? 0) - (currentPosition.page ?? 0)
        );

        // 5. Create Initial Semester Goal for Beginner Program
        const newGoal: IGoal = await Goal.create({
            student: newStudent._id,
            semester: "Harmattan",
            type: "nuru_al_bayan",
            title: `${currentUser.name}'s Nur Al-Bayan Reading Goal`,
            start: currentPosition,
            current: currentPosition,
            target: targetPosition,
            targetPages,
            targetChapters,
        });

        // 6. Update User Onboarding Status
        await User.findByIdAndUpdate(userObjectId, {
            role: "student",
            isOnboarded: true,
        });

        revalidatePath("/dashboard");
        return {
            success: true,
            studentId: String(newStudent._id),
            goalId: String((newGoal as any)._id),
        };
    } catch (error: any) {
        console.error("Error completing beginner onboarding:", error);
        return {
            success: false,
            message: error.message || "Failed to create beginner student profile.",
        };
    }
}




// ----------------------------------------------------------------------------
// EDIT-PROFILE ACTIONS
// ----------------------------------------------------------------------------

export interface UpdateStudentProfileInput {
    gender: "male" | "female";
    matricNumber?: string;
    faculty?: string;
    department?: string;
    level?: number;
    currentMemorization?: MemorizationPosition;
    expectedMemorization?: MemorizationPosition;
}

export async function updateStudentProfile(data: UpdateStudentProfileInput) {
    try {
        await connectDB();

        const currentUser = await getSession();
        if (!currentUser) return { success: false, message: "Unauthorized request." };

        const userObjectId = new mongoose.Types.ObjectId(currentUser.id);
        const student = await Student.findOne({ user: userObjectId });
        if (!student) return { success: false, message: "Student profile not found." };

        // --- Academic info ---
        student.gender = data.gender;
        student.matricNumber = data.matricNumber?.trim() || undefined;
        if (data.faculty !== undefined) student.faculty = data.faculty;
        if (data.department !== undefined) student.department = data.department;
        if (data.level !== undefined) student.level = Number(data.level);

        // --- Memorization (student.currentMemorization) ---
        if (data.currentMemorization) {
            student.currentMemorization = data.currentMemorization;
        }
        await student.save();

        // --- Goal ---
        const goal = await Goal.findOne({ student: student._id, type: "memorization" });
        if (goal && data.currentMemorization && data.expectedMemorization) {
            goal.current = data.currentMemorization;
            goal.target = data.expectedMemorization;

            const targetVerses = Math.abs(
                verseOrdinal(data.expectedMemorization) - verseOrdinal(data.currentMemorization)
            );
            goal.targetVerses = targetVerses;

            try {
                const [currentPos, targetPos] = await Promise.all([
                    getMemorizationPosition(
                        data.currentMemorization.surah!,
                        Number(data.currentMemorization.aayah!)
                    ),
                    getMemorizationPosition(
                        data.expectedMemorization.surah!,
                        Number(data.expectedMemorization.aayah!)
                    ),
                ]);
                goal.targetPages = Math.abs(
                    (Number(targetPos.page) ?? 0) - (Number(currentPos.page) ?? 0)
                );
            } catch (err) {
                console.error("QF page lookup failed during student update:", err);
            }

            await goal.save();
        }

        revalidatePath("/dashboard");
        revalidatePath("/profile/edit");
        return { success: true };
    } catch (error: any) {
        console.error("Error updating student profile:", error);
        return { success: false, message: error.message || "Failed to update profile." };
    }
}

export interface UpdateBeginnerProfileInput {
    gender: "male" | "female";
    matricNumber?: string;
    faculty?: string;
    department?: string;
    level?: number;
}

export async function updateBeginnerProfile(data: UpdateBeginnerProfileInput) {
    try {
        await connectDB();

        const currentUser = await getSession();
        if (!currentUser) return { success: false, message: "Unauthorized request." };

        const userObjectId = new mongoose.Types.ObjectId(currentUser.id);
        const student = await Student.findOne({ user: userObjectId });
        if (!student) return { success: false, message: "Student profile not found." };

        student.gender = data.gender;
        student.matricNumber = data.matricNumber?.trim() || undefined;
        if (data.faculty !== undefined) student.faculty = data.faculty;
        if (data.department !== undefined) student.department = data.department;
        if (data.level !== undefined) student.level = Number(data.level);
        await student.save();

        revalidatePath("/dashboard");
        revalidatePath("/profile/edit");
        return { success: true };
    } catch (error: any) {
        console.error("Error updating beginner profile:", error);
        return { success: false, message: error.message || "Failed to update profile." };
    }
}