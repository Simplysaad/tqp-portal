"use client";
import React, { useState } from "react";
import { createAssessment, publishAssessment } from "@/actions/assessment.action";
import { useRouter } from "next/navigation";

interface Props {
  adminId: string;
  tutorGroups: { _id: string; title: string }[];
  defaultYear?: number;
  defaultSemester?: 1 | 2;
}

export default function CreateAssessmentModal({
  adminId,
  tutorGroups,
  defaultYear = new Date().getFullYear(),
  defaultSemester = 1,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState<"monthly_test" | "semester_exam">("monthly_test");

  const [form, setForm] = useState({
    title: "",
    maxScore: type === "monthly_test" ? 20 : 60,
    academicYear: defaultYear,
    semester: defaultSemester,
    month: new Date().getMonth() + 1,
    startDate: "",
    endDate: "",
    tutorGroupId: "",
    meetingLink: "",
  });

  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const onTypeChange = (t: "monthly_test" | "semester_exam") => {
    setType(t);
    set("maxScore", t === "monthly_test" ? 20 : 60);
  };

  const submit = async (publish: boolean) => {
    setLoading(true);
    const res = await createAssessment({
      title: form.title,
      type,
      maxScore: form.maxScore,
      academicYear: Number(form.academicYear),
      semester: form.semester as 1 | 2,
      month: type === "monthly_test" ? Number(form.month) : undefined,
      startDate: new Date(form.startDate),
      endDate: new Date(form.endDate),
      tutorGroupId: type === "monthly_test" ? form.tutorGroupId : undefined,
      meetingLink: form.meetingLink || undefined,
      adminId,
    });
    setLoading(false);

    if (res.success && publish) {
      await publishAssessment(res.data!.assessmentId);
    }
    if (res.success) {
      setOpen(false);
      router.refresh();
    } else {
      alert(res.error);
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium"
      >
        + Create Assessment
      </button>

      {open && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold">Create Assessment</h2>

            <div>
              <label className="text-xs font-medium text-gray-700">Type</label>
              <div className="flex gap-2 mt-1">
                {(["monthly_test", "semester_exam"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => onTypeChange(t)}
                    className={`flex-1 py-2 text-xs rounded border ${
                      type === t
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "border-gray-300"
                    }`}
                  >
                    {t === "monthly_test" ? "Monthly Test (20)" : "Semester Exam (60)"}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-xs font-medium text-gray-700">Title</label>
                <input
                  value={form.title}
                  onChange={(e) => set("title", e.target.value)}
                  placeholder="e.g., Juz Amma Monthly Test — May"
                  className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-gray-700">Year</label>
                <input
                  type="number"
                  value={form.academicYear}
                  onChange={(e) => set("academicYear", Number(e.target.value))}
                  className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700">Semester</label>
                <select
                  value={form.semester}
                  onChange={(e) => set("semester", Number(e.target.value) as 1 | 2)}
                  className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
                >
                  <option value={1}>1</option>
                  <option value={2}>2</option>
                </select>
              </div>

              {type === "monthly_test" && (
                <div>
                  <label className="text-xs font-medium text-gray-700">Month</label>
                  <select
                    value={form.month}
                    onChange={(e) => set("month", Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                      <option key={m} value={m}>
                        {new Date(0, m - 1).toLocaleString("en", { month: "long" })}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {type === "monthly_test" ? (
                <div className="col-span-2">
                  <label className="text-xs font-medium text-gray-700">Tutor Group</label>
                  <select
                    value={form.tutorGroupId}
                    onChange={(e) => set("tutorGroupId", e.target.value)}
                    className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
                  >
                    <option value="">— Select group —</option>
                    {tutorGroups.map((g) => (
                      <option key={g._id} value={g._id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="col-span-2 bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-800">
                  Exam participants will be selected & shuffled across tutors after creation.
                  Click <strong>Shuffle</strong> on the assessment list once created.
                </div>
              )}

              <div>
                <label className="text-xs font-medium text-gray-700">Start Date</label>
                <input
                  type="datetime-local"
                  value={form.startDate}
                  onChange={(e) => set("startDate", e.target.value)}
                  className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700">End Date</label>
                <input
                  type="datetime-local"
                  value={form.endDate}
                  onChange={(e) => set("endDate", e.target.value)}
                  className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
                />
              </div>

              <div className="col-span-2">
                <label className="text-xs font-medium text-gray-700">
                  Default Meeting Link (optional)
                </label>
                <input
                  value={form.meetingLink}
                  onChange={(e) => set("meetingLink", e.target.value)}
                  placeholder="https://meet.google.com/..."
                  className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setOpen(false)}
                className="flex-1 py-2 text-sm border rounded-lg"
              >
                Cancel
              </button>
              <button
                disabled={loading}
                onClick={() => submit(false)}
                className="flex-1 py-2 text-sm border rounded-lg"
              >
                Save Draft
              </button>
              <button
                disabled={loading}
                onClick={() => submit(true)}
                className="flex-1 py-2 text-sm bg-emerald-600 text-white rounded-lg"
              >
                Publish
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}