"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Printer, RefreshCw } from "lucide-react";
import {
  AssignmentTableRow,
  getTutorGroupAssignmentsTable,
} from "@/actions/assignment.action";

export default function AssignmentTableView() {
  const [data, setData] = useState<AssignmentTableRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [program, setProgram] = useState("all");

  const fetchData = async () => {
    setLoading(true);
    const res = await getTutorGroupAssignmentsTable();
    if (res.success) {
      setData(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Get unique programs for the dropdown
  const programs = ["all", "normal", "beginner"]
    
  //   useMemo(() => {
  //   const unique = [...new Set(data.map((d) => d.program).filter(Boolean))];
  //   return unique.sort();
  // }, [data]);

  // This re-runs automatically whenever data or program changes
  const filteredData = useMemo(() => {
    if (program === "all") return data;
    return data.filter((d) => d.program === program);
  }, [data, program]);

  const totalStudents = filteredData.reduce(
    (acc, row) => acc + row.students.length,
    0
  );

  return (
    <div className="md:p-6 space-y-6">
      {/* Action Bar (Hidden when printing) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200/80 print:hidden">
        {/* Title & Stats */}
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight text-zinc-900">
              Tutor Group Assignments
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium text-zinc-600">
              {totalStudents} students assigned across {filteredData.length}{" "}
              tutor groups.
            </span>
          </div>
          <p className="text-xs text-zinc-500">
            Overview of all active tutor groups, assigned tutors, and students.
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Program Filter - THIS WAS MISSING */}
          <select
            value={program}
            onChange={(e) => setProgram(e.target.value)}
            className="bg-white border border-zinc-200 rounded-lg text-xs font-medium text-zinc-700 px-3 py-2 outline-none focus:ring-2 focus:ring-zinc-900/10"
          >
            <option value="all">All Programs</option>
            {programs.map((p) => (
              <option key={p} value={p} className="capitalize">
                {p}
              </option>
            ))}
          </select>

          <button
            onClick={fetchData}
            disabled={loading}
            title="Refresh data"
            aria-label="Refresh data"
            className="p-2 border border-zinc-200 bg-white rounded-lg text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 active:bg-zinc-100 transition shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 text-white px-3.5 py-2 rounded-lg text-xs font-semibold shadow-2xs transition active:scale-[0.99]"
          >
            <Printer className="w-4 h-4" /> Print Assignment Table
          </button>
        </div>
      </div>

      {/* Print Header (Visible only when printing) */}
      <div className="hidden print:block mb-6 border-b border-zinc-300 pb-3">
        <div className="flex items-baseline justify-between gap-4 mb-1">
          <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">
            Tutor Group Assignments
            {program !== "all" && (
              <span className="text-base font-medium text-zinc-500 capitalize">
                {" "}
                - {program}
              </span>
            )}
          </h1>
          <p className="text-xs text-zinc-500 font-mono">
            Generated: {new Date().toLocaleString()}
          </p>
        </div>
        <p className="text-xs font-medium text-zinc-700">
          {totalStudents} students assigned across {filteredData.length} tutor
          groups.
        </p>
      </div>

      {/* Main Table */}
      <div className="overflow-x-auto border border-zinc-200 rounded-lg shadow-2xs">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-zinc-100 text-zinc-700 font-semibold border-b border-zinc-200">
              <th className="p-3 border-r border-zinc-200">
                Group / Tutor Info
              </th>
              <th className="p-3 border-r border-zinc-200">
                Schedule & Capacity
              </th>
              <th className="p-3">Assigned Students</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 bg-white">
            {loading ? (
              <tr>
                <td colSpan={3} className="p-8 text-center text-zinc-400">
                  Loading assignments...
                </td>
              </tr>
            ) : filteredData.length === 0 ? (
              <tr>
                <td colSpan={3} className="p-8 text-center text-zinc-400">
                  No groups found for this program.
                </td>
              </tr>
            ) : (
              filteredData.map((row) => (
                <tr key={row.groupId} className="align-top hover:bg-zinc-50/50">
                  {/* Group & Tutor Details */}
                  <td className="p-3 border-r border-zinc-200 space-y-1 w-1/4">
                    <div className="font-bold text-zinc-900">
                      {row.groupName}
                    </div>
                    <div className="text-zinc-600">
                      <span className="font-semibold text-zinc-800">Tutor:</span>{" "}
                      {row.tutorName}
                    </div>
                    <div className="text-zinc-400 text-[11px]">
                      {row.tutorEmail}
                    </div>
                    <div className="text-[11px] capitalize text-zinc-500">
                      {row.program}
                    </div>
                  </td>

                  {/* Schedule & Capacity Details */}
                  <td className="p-3 border-r border-zinc-200 space-y-1 w-1/4">
                    <div>
                      <span className="font-semibold text-zinc-700">
                        Capacity:
                      </span>{" "}
                      {row.capacity}
                    </div>
                    <div className="text-zinc-600">
                      <span className="font-semibold text-zinc-700">
                        Schedule:
                      </span>{" "}
                      {row.schedulesSummary}
                    </div>
                  </td>

                  {/* Enrolled Students Table */}
                  <td className="p-3 w-1/2">
                    {row.students.length === 0 ? (
                      <span className="text-zinc-400 italic">
                        No students assigned
                      </span>
                    ) : (
                      <ul className="divide-y divide-zinc-100">
                        {row.students.map((student) => (
                          <li
                            key={student.id}
                            className="py-1.5 flex items-center justify-between"
                          >
                            <div>
                              <span className="font-semibold text-zinc-800">
                                {student.name}
                              </span>
                              <span className="text-zinc-400 text-[10px] ml-2">
                                ({student.email})
                              </span>
                            </div>
                            <div className="flex gap-2 text-[11px] text-zinc-500">
                              <span className="px-1.5 print:hidden py-0.5 bg-zinc-100 rounded text-zinc-600">
                                Juz {student.juz}
                              </span>
                              <span className="capitalize print:hidden">
                                {student.gender}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}