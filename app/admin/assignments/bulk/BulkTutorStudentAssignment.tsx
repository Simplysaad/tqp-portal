"use client";

import React, { useState, useMemo, useTransition } from "react";
import {
  assignStudentsToTutor,
  getManualBulkAssignmentData,
  ManualBulkAssignmentData,
  ManualAssignmentTutorRow,
} from "@/actions/assignment.action";

interface BulkTutorStudentAssignmentProps {
  initialData: ManualBulkAssignmentData;
}

export default function BulkTutorStudentAssignment({
  initialData,
}: BulkTutorStudentAssignmentProps) {
  const [data, setData] = useState<ManualBulkAssignmentData>(initialData);
  const [selectedTutorKey, setSelectedTutorKey] = useState<string>(
    initialData.tutors[0]?.groupId || initialData.tutors[0]?.tutorId || "",
  );
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [tutorSearch, setTutorSearch] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "warning";
    text: string;
    details?: string[];
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const getTutorKey = (tutor: ManualAssignmentTutorRow) =>
    tutor.groupId || tutor.tutorId;

  const selectedTutor = useMemo(
    () =>
      data.tutors.find((t) => getTutorKey(t) === selectedTutorKey) || null,
    [data.tutors, selectedTutorKey],
  );

  const filteredTutors = useMemo(() => {
    const q = tutorSearch.trim().toLowerCase();
    if (!q) return data.tutors;
    return data.tutors.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.gender.toLowerCase().includes(q) ||
        t.surahFrom.toLowerCase().includes(q) ||
        t.surahTo.toLowerCase().includes(q),
    );
  }, [data.tutors, tutorSearch]);

  const filteredUnassigned = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return data.unassignedStudents;
    return data.unassignedStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.program.toLowerCase().includes(q) ||
        s.currentMemorizationLabel.toLowerCase().includes(q) ||
        s.gender.toLowerCase().includes(q),
    );
  }, [data.unassignedStudents, studentSearch]);

  const handleSelectTutor = (tutor: ManualAssignmentTutorRow) => {
    setSelectedTutorKey(getTutorKey(tutor));
    setSelectedStudentIds([]);
    setFeedback(null);
  };

  const toggleStudent = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId],
    );
  };

  const toggleSelectAllFiltered = () => {
    const visibleIds = filteredUnassigned.map((s) => s._id);
    const allChecked =
      visibleIds.length > 0 &&
      visibleIds.every((id) => selectedStudentIds.includes(id));

    if (allChecked) {
      setSelectedStudentIds((prev) =>
        prev.filter((id) => !visibleIds.includes(id)),
      );
    } else {
      setSelectedStudentIds((prev) =>
        Array.from(new Set([...prev, ...visibleIds])),
      );
    }
  };

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!selectedTutor) {
      setFeedback({
        type: "error",
        text: "Click a tutor first before assigning students.",
      });
      return;
    }

    if (selectedStudentIds.length === 0) {
      setFeedback({
        type: "error",
        text: "Select at least one unassigned student to assign.",
      });
      return;
    }

    const targetId = selectedTutor.groupId || selectedTutor.tutorId;

    startTransition(async () => {
      const res = await assignStudentsToTutor(selectedStudentIds, targetId);

      const refreshed = await getManualBulkAssignmentData();
      if (refreshed.success && refreshed.data) {
        setData(refreshed.data);
      }

      const failedReasons = (res.summary?.results || [])
        .filter((r) => !r.assigned && r.reason)
        .map((r) => r.reason!);

      setSelectedStudentIds([]);

      if (!res.success) {
        setFeedback({
          type: "error",
          text: res.message || "Could not assign selected students.",
          details: failedReasons.length > 0 ? failedReasons : undefined,
        });
        return;
      }

      if (failedReasons.length > 0) {
        setFeedback({
          type: "warning",
          text: `${res.message} You can now click the next tutor for remaining students.`,
          details: failedReasons,
        });
        return;
      }

      setFeedback({
        type: "success",
        text: `${res.message} Click the next tutor to assign more students.`,
      });
    });
  };

  const assignedStudentsCount =
    data.totalStudentsCount - data.unassignedStudents.length;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      {/* Header & Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Bulk Tutor–Student Assignment
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Click a tutor, pick unassigned students, submit, then repeat for
            the next tutor.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 text-xs font-semibold">
          <span className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
            Unassigned: {data.unassignedStudents.length}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
            Assigned: {assignedStudentsCount} / {data.totalStudentsCount}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-800">
            Tutors: {data.tutors.length}
          </span>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-xl border text-sm space-y-1 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : feedback.type === "warning"
                ? "bg-amber-50 border-amber-200 text-amber-900"
                : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          <p className="font-semibold">{feedback.text}</p>
          {feedback.details && feedback.details.length > 0 && (
            <ul className="list-disc list-inside text-xs space-y-0.5 pt-1">
              {feedback.details.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Interactive Assignment Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Step 1: Click a Tutor */}
        <div className="lg:col-span-5 bg-white border border-gray-200 rounded-xl p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-700">
              1. Click a Tutor
            </h2>
            <span className="text-xs text-gray-400">
              {filteredTutors.length} shown
            </span>
          </div>

          <input
            type="text"
            value={tutorSearch}
            onChange={(e) => setTutorSearch(e.target.value)}
            placeholder="Filter tutors by name, gender, surah..."
            className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />

          <div className="space-y-2.5 max-h-[450px] overflow-y-auto pr-1">
            {filteredTutors.length === 0 ? (
              <p className="text-xs text-gray-500 py-8 text-center">
                No tutors found.
              </p>
            ) : (
              filteredTutors.map((tutor) => {
                const key = getTutorKey(tutor);
                const isSelected = key === selectedTutorKey;
                const isFull = tutor.assignedCount >= tutor.maxCapacity;

                return (
                  <button
                    key={key || tutor.name}
                    type="button"
                    onClick={() => handleSelectTutor(tutor)}
                    className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer ${
                      isSelected
                        ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-600/20"
                        : "border-gray-200 bg-white hover:bg-gray-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-gray-900 capitalize">
                          {tutor.name}
                        </p>
                        <p className="text-xs text-gray-500 capitalize">
                          Gender: {tutor.gender} • {tutor.schedulesSummary}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                          isFull
                            ? "bg-rose-100 text-rose-700"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {tutor.assignedCount}/{tutor.maxCapacity}
                      </span>
                    </div>

                    <p className="text-xs text-gray-700 mt-1.5">
                      <span className="font-semibold">Surah:</span>{" "}
                      {tutor.surahFrom} → {tutor.surahTo}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Step 2: Pick Unassigned Students & Submit */}
        <form
          onSubmit={handleAssignSubmit}
          className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-4"
        >
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b pb-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-gray-700">
                  2. Pick Unassigned Students
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Selected Tutor:{" "}
                  <strong className="text-emerald-700 capitalize">
                    {selectedTutor ? selectedTutor.name : "None"}
                  </strong>
                  {selectedTutor && (
                    <span className="ml-2 text-gray-500">
                      ({selectedTutor.gender} • {selectedTutor.surahFrom} →{" "}
                      {selectedTutor.surahTo})
                    </span>
                  )}
                </p>
              </div>

              {filteredUnassigned.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAllFiltered}
                  className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer self-start sm:self-auto"
                >
                  {filteredUnassigned.every((s) =>
                    selectedStudentIds.includes(s._id),
                  )
                    ? "Unselect Shown"
                    : "Select Shown"}
                </button>
              )}
            </div>

            <input
              type="text"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="Filter unassigned students by name, gender, program, memorization..."
              className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />

            <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
              {data.unassignedStudents.length === 0 ? (
                <div className="py-10 text-center border border-dashed rounded-xl bg-gray-50">
                  <p className="text-sm font-semibold text-emerald-700">
                    All students have been assigned!
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    No unassigned students remaining.
                  </p>
                </div>
              ) : filteredUnassigned.length === 0 ? (
                <p className="text-xs text-gray-500 py-8 text-center">
                  No unassigned students match your search.
                </p>
              ) : (
                filteredUnassigned.map((student) => {
                  const isChecked = selectedStudentIds.includes(student._id);
                  return (
                    <label
                      key={student._id}
                      className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition cursor-pointer ${
                        isChecked
                          ? "border-emerald-600 bg-emerald-50/60"
                          : "border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleStudent(student._id)}
                          className="h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-600"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate capitalize">
                            {student.name}
                          </p>
                          <p className="text-xs text-gray-500 truncate">
                            Program:{" "}
                            <span className="capitalize">
                              {student.program}
                            </span>{" "}
                            • Progress:{" "}
                            <span className="font-medium text-gray-700">
                              {student.currentMemorizationLabel}
                            </span>
                            {student.preferredTime
                              ? ` • ${student.preferredTime}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      <span className="text-xs font-medium px-2.5 py-0.5 rounded bg-gray-100 text-gray-700 capitalize shrink-0">
                        {student.gender}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="pt-3 border-t flex items-center justify-between gap-3">
            <span className="text-xs text-gray-600">
              Selected: <strong>{selectedStudentIds.length}</strong> student(s)
            </span>

            <button
              type="submit"
              disabled={
                isPending || !selectedTutor || selectedStudentIds.length === 0
              }
              className="px-5 py-2.5 text-xs sm:text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
            >
              {isPending
                ? "Assigning..."
                : `Assign to ${selectedTutor?.name || "Tutor"}`}
            </button>
          </div>
        </form>
      </div>

      {/* All Tutors Table */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-gray-900">
              All Tutors & Assigned Students
            </h2>
            <p className="text-xs text-gray-500">
              Click any row to select that tutor above.
            </p>
          </div>
          <span className="text-xs font-medium text-gray-500">
            {data.tutors.length} tutor(s)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-gray-50 border-b text-xs uppercase tracking-wider text-gray-500">
                <th className="py-3 px-4 font-semibold">Name</th>
                <th className="py-3 px-4 font-semibold">Gender</th>
                <th className="py-3 px-4 font-semibold">Surah From</th>
                <th className="py-3 px-4 font-semibold">Surah To</th>
                <th className="py-3 px-4 font-semibold">Capacity</th>
                <th className="py-3 px-4 font-semibold">Assigned Students</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.tutors.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 px-4 text-center text-xs text-gray-500"
                  >
                    No tutors found.
                  </td>
                </tr>
              ) : (
                data.tutors.map((tutor) => {
                  const key = getTutorKey(tutor);
                  const isSelected = key === selectedTutorKey;

                  return (
                    <tr
                      key={key || tutor.name}
                      onClick={() => handleSelectTutor(tutor)}
                      className={`transition cursor-pointer ${
                        isSelected ? "bg-emerald-50/50" : "hover:bg-gray-50"
                      }`}
                    >
                      <td className="py-3 px-4 font-semibold text-gray-900 capitalize whitespace-nowrap">
                        {tutor.name}
                      </td>
                      <td className="py-3 px-4 text-gray-700 capitalize whitespace-nowrap">
                        {tutor.gender}
                      </td>
                      <td className="py-3 px-4 text-gray-700 whitespace-nowrap">
                        {tutor.surahFrom}
                      </td>
                      <td className="py-3 px-4 text-gray-700 whitespace-nowrap">
                        {tutor.surahTo}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-800">
                          {tutor.assignedCount} / {tutor.maxCapacity}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {tutor.assignedStudents.length === 0 ? (
                          <span className="text-xs text-gray-400 italic">
                            No students assigned
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {tutor.assignedStudents.map((stu) => (
                              <span
                                key={stu._id}
                                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 capitalize"
                              >
                                {stu.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
