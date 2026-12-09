"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
    updateStudentProfile,
    lookupMemorizationPosition,
} from "@/actions/student.action";
import SearchableSelect from "@/components/SearchableSelect";
import { QURAN_SURAHS } from "@/lib/surah";
import { getDepartments, getFaculties } from "@/lib/faculties";

interface MemorizationPosition {
    surah: string;
    aayah: number | string;
    juz?: number | string;
    page?: number | string;
}

interface StudentDoc {
    gender?: "male" | "female" | "";
    matricNumber?: string;
    faculty?: string;
    department?: string;
    level?: number | string;
    currentMemorization?: MemorizationPosition;
}

interface GoalDoc {
    current?: MemorizationPosition;
    target?: MemorizationPosition;
}

interface FormState {
    gender: "male" | "female" | "";
    matricNumber: string;
    faculty: string;
    department: string;
    level: string;
    currentMemorization: MemorizationPosition;
    expectedMemorization: MemorizationPosition;
}

function useMemorizationLookup(
    memorization: MemorizationPosition,
    onUpdate: (juz: number, page: number) => void
) {
    const [isLookingUp, setIsLookingUp] = useState(false);
    const { surah, aayah: aayahRaw } = memorization;

    useEffect(() => {
        const aayah = Number(aayahRaw);
        const meta = QURAN_SURAHS.find((s) => s.name === surah);

        if (!surah || !meta || !aayah || aayah < 1 || aayah > meta.totalAayahs) {
            setIsLookingUp(false);
            onUpdate(0, 0);
            return;
        }

        setIsLookingUp(true);
        const timer = setTimeout(async () => {
            try {
                const res = await lookupMemorizationPosition(surah, aayah);
                if (res?.success) {
                    onUpdate(Number(res.juz) ?? 0, Number(res.page) ?? 0);
                }
            } catch (err) {
                console.error("Failed to lookup verse details:", err);
            } finally {
                setIsLookingUp(false);
            }
        }, 500);

        return () => clearTimeout(timer);
    }, [surah, aayahRaw]);

    return isLookingUp;
}

export default function StudentEditForm({
    student,
    goal,
}: {
    student: StudentDoc;
    goal: GoalDoc | null;
}) {
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const initialCurrent =
        goal?.current ?? student.currentMemorization ?? { surah: "", aayah: 0, juz: 0, page: 0 };
    const initialTarget =
        goal?.target ?? { surah: "", aayah: 0, juz: 0, page: 0 };

    const [formData, setFormData] = useState<FormState>({
        gender: (student.gender as FormState["gender"]) || "",
        matricNumber: student.matricNumber || "",
        faculty: student.faculty || "",
        department: student.department || "",
        level: student.level ? String(student.level) : "",
        currentMemorization: {
            surah: initialCurrent.surah || "",
            aayah: initialCurrent.aayah || 0,
            juz: initialCurrent.juz || 0,
            page: initialCurrent.page || 0,
        },
        expectedMemorization: {
            surah: initialTarget.surah || "",
            aayah: initialTarget.aayah || 0,
            juz: initialTarget.juz || 0,
            page: initialTarget.page || 0,
        },
    });

    const handleCurrentUpdate = useCallback((juz: number, page: number) => {
        setFormData((prev) => ({
            ...prev,
            currentMemorization: { ...prev.currentMemorization, juz, page },
        }));
    }, []);

    const handleGoalUpdate = useCallback((juz: number, page: number) => {
        setFormData((prev) => ({
            ...prev,
            expectedMemorization: { ...prev.expectedMemorization, juz, page },
        }));
    }, []);

    const lookingUpCurrent = useMemorizationLookup(formData.currentMemorization, handleCurrentUpdate);
    const lookingUpExpected = useMemorizationLookup(formData.expectedMemorization, handleGoalUpdate);

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
    ) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleMemorizationChange = (
        target: "currentMemorization" | "expectedMemorization",
        name: string,
        value: string | number
    ) => {
        setFormData((prev) => ({
            ...prev,
            [target]: { ...prev[target], [name]: value },
        }));
    };

    const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError(null);

        if (!formData.gender) { setError("Select your gender."); scrollToTop(); return; }
        if (!formData.matricNumber) { setError("Enter your Matric number."); scrollToTop(); return; }
        if (!formData.faculty) { setError("Select your faculty."); scrollToTop(); return; }
        if (!formData.department) { setError("Select your department."); scrollToTop(); return; }
        if (!formData.level) { setError("Select your academic level."); scrollToTop(); return; }
        if (!formData.currentMemorization.surah || !formData.currentMemorization.aayah) {
            setError("Provide both your current Surah and Ayah."); scrollToTop(); return;
        }
        if (!formData.expectedMemorization.surah || !formData.expectedMemorization.aayah) {
            setError("Provide both your target Surah and Ayah."); scrollToTop(); return;
        }

        setLoading(true);
        try {
            const payload = {
                gender: formData.gender as "male" | "female",
                matricNumber: formData.matricNumber,
                faculty: formData.faculty,
                department: formData.department,
                level: Number(formData.level),
                currentMemorization: {
                    surah: formData.currentMemorization.surah,
                    aayah: Number(formData.currentMemorization.aayah),
                    juz: Number(formData.currentMemorization.juz) || 0,
                    page: Number(formData.currentMemorization.page) || 0,
                },
                expectedMemorization: {
                    surah: formData.expectedMemorization.surah,
                    aayah: Number(formData.expectedMemorization.aayah),
                    juz: Number(formData.expectedMemorization.juz) || 0,
                    page: Number(formData.expectedMemorization.page) || 0,
                },
            };

            const res = await updateStudentProfile(payload);
            if (!res.success) {
                setError(res.message || "An error occurred while saving.");
                setLoading(false);
            } else {
                router.push("/dashboard");
            }
        } catch (err: any) {
            setError(err.message || "An unexpected error occurred.");
            setLoading(false);
        }
    }

    return (
        <div className="max-w-xl mx-auto my-8 p-6 sm:p-8 bg-white border border-emerald-900/15 rounded-2xl shadow-sm space-y-6">
            <div>
                <h2 className="text-2xl font-bold text-emerald-950">Edit Student Profile</h2>
                <p className="text-sm text-gray-500 mt-1">
                    Update your academic details and memorization progress.
                </p>
            </div>

            {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-xl">
                    {error}
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-semibold text-emerald-950 uppercase tracking-wider mb-1">
                            Gender *
                        </label>
                        <SearchableSelect
                            name="gender"
                            options={["male", "female"]}
                            value={formData.gender}
                            onChange={(val: string) =>
                                setFormData((prev) => ({ ...prev, gender: val as FormState["gender"] }))
                            }
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-emerald-950 uppercase tracking-wider mb-1">
                            Matric Number *
                        </label>
                        <input
                            type="text"
                            name="matricNumber"
                            value={formData.matricNumber}
                            onChange={handleChange}
                            placeholder="e.g. 21/15CD001"
                            className="w-full border border-emerald-900/20 p-2.5 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-800"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-semibold text-emerald-950 uppercase tracking-wider mb-1">
                            Faculty *
                        </label>
                        <SearchableSelect
                            name="faculty"
                            value={formData.faculty}
                            onChange={(val: string) =>
                                setFormData((prev) => ({ ...prev, faculty: val, department: "" }))
                            }
                            options={getFaculties()}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-emerald-950 uppercase tracking-wider mb-1">
                            Department *
                        </label>
                        <SearchableSelect
                            name="department"
                            value={formData.department}
                            onChange={(val: string) =>
                                setFormData((prev) => ({ ...prev, department: val }))
                            }
                            options={getDepartments(formData.faculty)}
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-emerald-950 uppercase tracking-wider mb-1">
                        Academic Level *
                    </label>
                    <SearchableSelect
                        name="level"
                        value={formData.level}
                        onChange={(val: string) =>
                            setFormData((prev) => ({ ...prev, level: val }))
                        }
                        options={["100", "200", "300", "400", "500", "600", "700"]}
                    />
                </div>

                {/* Current memorization */}
                <div className="p-4 border border-emerald-900/15 rounded-xl bg-emerald-50/50 space-y-3">
                    <div>
                        <h3 className="text-xs font-bold text-emerald-950 uppercase tracking-wider">
                            Current Memorization Status
                        </h3>
                        <p className="text-xs text-emerald-800/80">
                            Where you are right now — updating this will update your active goal.
                        </p>
                    </div>

                    <SearchableSelect
                        placeholder="Current Surah *"
                        name="surah"
                        value={formData.currentMemorization.surah}
                        options={QURAN_SURAHS.map((s) => s.name)}
                        onChange={(val: string) =>
                            handleMemorizationChange("currentMemorization", "surah", val)
                        }
                    />

                    <div className="grid grid-cols-3 gap-2">
                        <div>
                            <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Aayah *</label>
                            <input
                                type="number"
                                value={formData.currentMemorization.aayah || ""}
                                onChange={(e) =>
                                    handleMemorizationChange("currentMemorization", "aayah", e.target.value)
                                }
                                placeholder="e.g. 255"
                                min={1}
                                max={QURAN_SURAHS.find((s) => s.name === formData.currentMemorization.surah)?.totalAayahs}
                                className="w-full border border-emerald-900/20 p-2 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-800"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Juz (auto)</label>
                            <input
                                type="number"
                                readOnly
                                tabIndex={-1}
                                value={formData.currentMemorization.juz || ""}
                                placeholder="—"
                                className="w-full border border-emerald-900/20 p-2 rounded-lg text-sm bg-gray-100 text-gray-600 cursor-not-allowed"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Page (auto)</label>
                            <input
                                type="number"
                                readOnly
                                tabIndex={-1}
                                value={formData.currentMemorization.page || ""}
                                placeholder="—"
                                className="w-full border border-emerald-900/20 p-2 rounded-lg text-sm bg-gray-100 text-gray-600 cursor-not-allowed"
                            />
                        </div>
                    </div>
                    <p className="text-[10px] text-gray-500">
                        {lookingUpCurrent ? "Looking up juz & page…" : "Juz & page auto-fill from Surah + Aayah."}
                    </p>
                </div>

                {/* Target memorization */}
                <div className="p-4 border border-emerald-900/15 rounded-xl bg-emerald-50/50 space-y-3">
                    <div>
                        <h3 className="text-xs font-bold text-emerald-950 uppercase tracking-wider">
                            Memorization Goal
                        </h3>
                        <p className="text-xs text-emerald-800/80">
                            Where you want to be by the end of the semester.
                        </p>
                    </div>

                    <SearchableSelect
                        placeholder="Target Surah *"
                        name="surah"
                        value={formData.expectedMemorization.surah}
                        options={QURAN_SURAHS.map((s) => s.name)}
                        onChange={(val: string) =>
                            handleMemorizationChange("expectedMemorization", "surah", val)
                        }
                    />

                    <div className="grid grid-cols-3 gap-2">
                        <div>
                            <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Aayah *</label>
                            <input
                                type="number"
                                value={formData.expectedMemorization.aayah || ""}
                                onChange={(e) =>
                                    handleMemorizationChange("expectedMemorization", "aayah", e.target.value)
                                }
                                placeholder="e.g. 255"
                                min={1}
                                max={QURAN_SURAHS.find((s) => s.name === formData.expectedMemorization.surah)?.totalAayahs}
                                className="w-full border border-emerald-900/20 p-2 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-800"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Juz (auto)</label>
                            <input
                                type="number"
                                readOnly
                                tabIndex={-1}
                                value={formData.expectedMemorization.juz || ""}
                                placeholder="—"
                                className="w-full border border-emerald-900/20 p-2 rounded-lg text-sm bg-gray-100 text-gray-600 cursor-not-allowed"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-medium text-gray-500 mb-0.5">Page (auto)</label>
                            <input
                                type="number"
                                readOnly
                                tabIndex={-1}
                                value={formData.expectedMemorization.page || ""}
                                placeholder="—"
                                className="w-full border border-emerald-900/20 p-2 rounded-lg text-sm bg-gray-100 text-gray-600 cursor-not-allowed"
                            />
                        </div>
                    </div>
                    <p className="text-[10px] text-gray-500">
                        {lookingUpExpected ? "Looking up juz & page…" : "Juz & page auto-fill from Surah + Aayah."}
                    </p>
                </div>

                <button
                    type="submit"
                    disabled={loading || lookingUpCurrent || lookingUpExpected}
                    className="w-full py-3 bg-emerald-900 text-white text-sm font-semibold rounded-xl hover:bg-emerald-950 transition disabled:opacity-50 cursor-pointer shadow-md shadow-emerald-950/10"
                >
                    {loading ? "Saving Changes..." : "Save Changes"}
                </button>
            </form>
        </div>
    );
}