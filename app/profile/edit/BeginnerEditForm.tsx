"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateBeginnerProfile } from "@/actions/student.action";
import SearchableSelect from "@/components/SearchableSelect";
import { getDepartments, getFaculties } from "@/lib/faculties";

interface StudentDoc {
    gender?: "male" | "female" | "";
    matricNumber?: string;
    faculty?: string;
    department?: string;
    level?: number | string;
}

export default function BeginnerEditForm({ student }: { student: StudentDoc }) {
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const [formData, setFormData] = useState({
        gender: (student.gender as "male" | "female" | "") || "",
        matricNumber: student.matricNumber || "",
        faculty: student.faculty || "",
        department: student.department || "",
        level: student.level ? String(student.level) : "",
    });

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
    ) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError(null);

        if (!formData.gender) return setError("Select your gender.");
        if (!formData.matricNumber) return setError("Enter your Matric number.");
        if (!formData.faculty) return setError("Select your faculty.");
        if (!formData.department) return setError("Select your department.");
        if (!formData.level) return setError("Select your academic level.");

        setLoading(true);
        try {
            const res = await updateBeginnerProfile({
                gender: formData.gender as "male" | "female",
                matricNumber: formData.matricNumber,
                faculty: formData.faculty,
                department: formData.department,
                level: Number(formData.level),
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
        <div className="max-w-xl mx-auto my-8 p-6 sm:p-8 bg-white border border-emerald-900/15 rounded-2xl shadow-sm space-y-6">
            <div>
                <h2 className="text-2xl font-bold text-emerald-950">Edit Profile</h2>
                <p className="text-sm text-gray-500 mt-1">
                    Update your academic details. Nur Al-Bayan positions are managed from your dashboard.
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
                                setFormData((prev) => ({ ...prev, gender: val as "male" | "female" | "" }))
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

                <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 bg-emerald-900 text-white text-sm font-semibold rounded-xl hover:bg-emerald-950 transition disabled:opacity-50 cursor-pointer shadow-md shadow-emerald-950/10"
                >
                    {loading ? "Saving Changes..." : "Save Changes"}
                </button>
            </form>
        </div>
    );
}