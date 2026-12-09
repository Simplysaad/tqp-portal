"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
    updateTutorProfile,
    TutorProfileScheduleInput,
    CreateScheduleInput,
} from "@/actions/tutor.action";
import SearchableSelect from "@/components/SearchableSelect";
import { QURAN_SURAHS } from "@/lib/surah";

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

interface TutorDoc {
    gender?: "male" | "female" | "";
    maximumStudents?: number;
    memorizationRange?: {
        start?: { surah?: string; ayah?: number };
        end?: { surah?: string; ayah?: number };
    };
}

interface ScheduleDoc {
    _id: string;
    dayOfWeek: string;
    startTime: number;
    endTime: number;
    mode?: "online" | "physical";
    googleMeetLink?: string;
}

interface EditScheduleInput extends TutorProfileScheduleInput {
    _id?: string;
}

function minutesToTimeString(minutes: number): string {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export default function TutorEditForm({
    tutor,
    schedules: initialSchedulesFromDb,
}: {
    tutor: TutorDoc;
    schedules: ScheduleDoc[];
}) {
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const initialStartSurah = tutor.memorizationRange?.start?.surah || "Al-Fatihah";
    const initialStartAyah = tutor.memorizationRange?.start?.ayah || 1;
    const initialEndSurah = tutor.memorizationRange?.end?.surah || "An-Nas";
    const initialEndAyah = tutor.memorizationRange?.end?.ayah || 6;

    const [gender, setGender] = useState<"male" | "female" | "">(
        (tutor.gender as "male" | "female") || ""
    );
    const [maxStudents, setMaxStudents] = useState<number>(
        tutor.maximumStudents ?? 5
    );

    const [startSurah, setStartSurah] = useState<string>(initialStartSurah);
    const [startAyah, setStartAyah] = useState<number | "">(initialStartAyah);
    const [endSurah, setEndSurah] = useState<string>(initialEndSurah);
    const [endAyah, setEndAyah] = useState<number | "">(initialEndAyah);

    const initialSchedules: EditScheduleInput[] =
        initialSchedulesFromDb.length > 0
            ? initialSchedulesFromDb.map((s) => ({
                  _id: s._id,
                  dayOfWeek: s.dayOfWeek as CreateScheduleInput["dayOfWeek"],
                  startTimeStr: minutesToTimeString(s.startTime),
                  endTimeStr: minutesToTimeString(s.endTime),
                  mode: s.mode || "online",
                  googleMeetLink: s.googleMeetLink || "",
              }))
            : [
                  {
                      dayOfWeek: "monday",
                      startTimeStr: "09:00",
                      endTimeStr: "17:00",
                      mode: "online",
                      googleMeetLink: "",
                  },
              ];

    const [schedules, setSchedules] = useState<EditScheduleInput[]>(initialSchedules);

    const surahOptions = useMemo(
        () => QURAN_SURAHS.map((s) => ({ label: `${s.number}. ${s.name}`, value: s.name })),
        []
    );

    const getMaxAyahs = (surahName: string) =>
        QURAN_SURAHS.find((s) => s.name.toLowerCase() === surahName.toLowerCase())?.totalAayahs ?? 286;

    const getSurahNumber = (surahName: string) =>
        QURAN_SURAHS.find((s) => s.name.toLowerCase() === surahName.toLowerCase())?.number ?? 0;

    const addSlot = () => {
        setSchedules((prev) => [
            ...prev,
            {
                dayOfWeek: "monday",
                startTimeStr: "09:00",
                endTimeStr: "17:00",
                googleMeetLink: "",
                mode: "online",
            },
        ]);
    };

    const removeSlot = (index: number) => {
        setSchedules((prev) => prev.filter((_, i) => i !== index));
    };

    const updateSlot = (index: number, field: keyof EditScheduleInput, value: string) => {
        setSchedules((prev) => {
            const copy = [...prev];
            copy[index] = { ...copy[index], [field]: value };
            return copy;
        });
    };

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setLoading(true);
        setError(null);

        if (!gender) {
            setError("Select your gender.");
            setLoading(false);
            return;
        }

        const startAyahNum = Number(startAyah);
        const endAyahNum = Number(endAyah);

        if (
            !startSurah || !endSurah ||
            !startAyahNum || startAyahNum < 1 ||
            !endAyahNum || endAyahNum < 1
        ) {
            setError("Please select a valid starting and ending Surah and Ayah.");
            setLoading(false);
            return;
        }

        const startSurahNum = getSurahNumber(startSurah);
        const endSurahNum = getSurahNumber(endSurah);
        if (
            startSurahNum > endSurahNum ||
            (startSurahNum === endSurahNum && startAyahNum > endAyahNum)
        ) {
            setError("Ending memorization position cannot be before starting position.");
            setLoading(false);
            return;
        }

        // Client-side overlap check (same day)
        for (let i = 0; i < schedules.length; i++) {
            for (let j = i + 1; j < schedules.length; j++) {
                const a = schedules[i];
                const b = schedules[j];
                if (a.dayOfWeek !== b.dayOfWeek) continue;
                if (a.startTimeStr < b.endTimeStr && b.startTimeStr < a.endTimeStr) {
                    setError(`Two schedules overlap on ${a.dayOfWeek}. Please adjust the times.`);
                    setLoading(false);
                    return;
                }
            }
        }

        try {
            const res = await updateTutorProfile({
                gender,
                maximumStudents: maxStudents,
                memorizationRange: {
                    start: { surah: startSurah, ayah: startAyahNum },
                    end: { surah: endSurah, ayah: endAyahNum },
                },
                schedules,
            });

            if (!res.success) {
                setError(res.message || "An error occurred.");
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
        <div className="max-w-xl mx-auto my-8 p-6 sm:p-8 bg-white border border-emerald-900/15 rounded-2xl shadow-xs space-y-6">
            <div>
                <h2 className="text-xl sm:text-2xl font-bold text-emerald-950">Edit Tutor Profile</h2>
                <p className="text-xs sm:text-sm text-gray-500 mt-1">
                    Update your capacity, memorization range, and weekly availability.
                </p>
            </div>

            {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm rounded-xl">
                    {error}
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-semibold text-emerald-950 uppercase tracking-wider mb-1.5">
                            Gender *
                        </label>
                        <select
                            value={gender}
                            onChange={(e) => setGender(e.target.value as "male" | "female" | "")}
                            required
                            className="w-full border border-emerald-900/20 p-2.5 rounded-xl text-xs sm:text-sm bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-800 cursor-pointer"
                        >
                            <option value="">Select Gender</option>
                            <option value="male">Male</option>
                            <option value="female">Female</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-emerald-950 uppercase tracking-wider mb-1.5">
                            Max Student Capacity *
                        </label>
                        <input
                            type="number"
                            value={maxStudents}
                            onChange={(e) => setMaxStudents(Number(e.target.value))}
                            min={3}
                            required
                            className="w-full border border-emerald-900/20 p-2.5 rounded-xl text-xs sm:text-sm bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-800"
                        />
                    </div>
                </div>

                {/* Memorization Range */}
                <div className="space-y-3 pt-2 border-t border-emerald-900/10">
                    <div>
                        <label className="block text-xs font-bold text-emerald-950 uppercase tracking-wider">
                            Memorization Range *
                        </label>
                        <p className="text-[11px] text-gray-500 mt-0.5">
                            The portion of the Qur&apos;an you can teach.
                        </p>
                    </div>

                    <div className="p-3.5 rounded-xl border border-emerald-100 bg-emerald-50/30 space-y-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-900">
                            Start Position
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div className="sm:col-span-2">
                                <label className="block text-[11px] text-slate-600 mb-1">Start Surah</label>
                                <SearchableSelect
                                    options={surahOptions}
                                    value={startSurah}
                                    onChange={(val) => {
                                        setStartSurah(val);
                                        setStartAyah(1);
                                    }}
                                    placeholder="Select Start Surah"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] text-slate-600 mb-1">
                                    Start Ayah (Max {getMaxAyahs(startSurah)})
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    max={getMaxAyahs(startSurah)}
                                    value={startAyah}
                                    onChange={(e) =>
                                        setStartAyah(e.target.value === "" ? "" : Number(e.target.value))
                                    }
                                    required
                                    className="w-full px-3 py-2 border border-emerald-900/20 rounded-lg text-xs bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="p-3.5 rounded-xl border border-emerald-100 bg-emerald-50/30 space-y-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-900">
                            End Position
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div className="sm:col-span-2">
                                <label className="block text-[11px] text-slate-600 mb-1">End Surah</label>
                                <SearchableSelect
                                    options={surahOptions}
                                    value={endSurah}
                                    onChange={(val) => {
                                        setEndSurah(val);
                                        setEndAyah(getMaxAyahs(val));
                                    }}
                                    placeholder="Select End Surah"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] text-slate-600 mb-1">
                                    End Ayah (Max {getMaxAyahs(endSurah)})
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    max={getMaxAyahs(endSurah)}
                                    value={endAyah}
                                    onChange={(e) =>
                                        setEndAyah(e.target.value === "" ? "" : Number(e.target.value))
                                    }
                                    required
                                    className="w-full px-3 py-2 border border-emerald-900/20 rounded-lg text-xs bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Weekly schedules */}
                <div className="space-y-3 pt-2 border-t border-emerald-900/10">
                    <label className="block text-xs font-bold text-emerald-950 uppercase tracking-wider">
                        Weekly Schedules
                    </label>

                    <div className="space-y-3">
                        {schedules.map((slot, index) => (
                            <div
                                key={slot._id ?? `new-${index}`}
                                className="flex flex-col gap-3 p-3.5 sm:p-4 rounded-xl border border-emerald-100 bg-emerald-50/30"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2.5">
                                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                                        <select
                                            value={slot.dayOfWeek}
                                            onChange={(e) => updateSlot(index, "dayOfWeek", e.target.value)}
                                            className="capitalize px-3 py-1.5 rounded-lg border border-emerald-900/20 bg-white text-xs font-semibold text-emerald-950 focus:border-emerald-800 focus:outline-none cursor-pointer"
                                        >
                                            {DAYS.map((d) => (
                                                <option key={d} value={d}>{d}</option>
                                            ))}
                                        </select>

                                        <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-emerald-900/20">
                                            <input
                                                type="time"
                                                value={slot.startTimeStr}
                                                onChange={(e) => updateSlot(index, "startTimeStr", e.target.value)}
                                                required
                                                className="text-xs font-medium text-slate-700 focus:outline-none bg-transparent cursor-pointer"
                                            />
                                            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-900/60 px-0.5">
                                                to
                                            </span>
                                            <input
                                                type="time"
                                                value={slot.endTimeStr}
                                                onChange={(e) => updateSlot(index, "endTimeStr", e.target.value)}
                                                required
                                                className="text-xs font-medium text-slate-700 focus:outline-none bg-transparent cursor-pointer"
                                            />
                                        </div>
                                    </div>

                                    {schedules.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() => removeSlot(index)}
                                            className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2 py-1 rounded-md transition-colors ml-auto sm:ml-0 cursor-pointer"
                                        >
                                            Remove
                                        </button>
                                    )}
                                </div>

                                <div className="flex flex-col gap-1.5 pt-1.5 border-t border-emerald-900/10">
                                    <label className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-emerald-950/80">
                                        Meeting Link
                                    </label>
                                    <input
                                        type="url"
                                        placeholder="https://meet.google.com/abc-defg-hij"
                                        value={slot.googleMeetLink}
                                        onChange={(e) => updateSlot(index, "googleMeetLink", e.target.value)}
                                        required
                                        className="w-full px-3 py-2 text-xs rounded-lg border border-emerald-900/20 bg-white text-slate-800 placeholder:text-slate-400 focus:border-emerald-800 focus:outline-none transition-all"
                                    />
                                </div>
                            </div>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={addSlot}
                        className="text-xs font-semibold text-emerald-800 hover:text-emerald-950 transition inline-flex items-center gap-1 cursor-pointer pt-1"
                    >
                        + Add another Schedule
                    </button>
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 bg-emerald-900 text-white text-xs sm:text-sm font-semibold rounded-xl hover:bg-emerald-950 transition disabled:opacity-50 cursor-pointer shadow-md shadow-emerald-950/10"
                >
                    {loading ? "Saving Changes..." : "Save Changes"}
                </button>
            </form>
        </div>
    );
}