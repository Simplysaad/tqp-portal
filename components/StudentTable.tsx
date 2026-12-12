"use client";

import { useState } from "react";
import Link from "next/link";
import {
  User,
  CheckCircle2,
  ShieldAlert,
  Mars,
  Venus,
  Search,
} from "lucide-react";

export type StudentRow = {
  id: string;
  name: string;
  email: string;
  matricNumber: string;
  gender: string;
  level: string | null;
  department: string | null;
  memorizationJuz: number | null;
  isAssigned: boolean;
};

export default function StudentTable({ students }: { students: StudentRow[] }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const filtered = q
    ? students.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.matricNumber.toLowerCase().includes(q),
      )
    : students;

  return (
    <>
      <div className="bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden">
        {/* Search toolbar */}
        <div className="p-4 border-b border-zinc-200">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, matric no, or email…"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>
          {q && (
            <p className="text-xs text-zinc-400 mt-2">
              {filtered.length} result{filtered.length === 1 ? "" : "s"} for “
              {query}”
            </p>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-zinc-600">
            <thead className="bg-zinc-50 text-xs font-semibold uppercase text-zinc-500 border-b border-zinc-200">
              <tr>
                <th className="px-6 py-3.5">Student</th>
                <th className="px-6 py-3.5">Matric Number</th>
                <th className="px-6 py-3.5">Gender</th>
                <th className="px-6 py-3.5">Level / Dept</th>
                <th className="px-6 py-3.5">Memorization</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {filtered.map((student) => (
                <tr
                  key={student.id}
                  className="hover:bg-zinc-50/50 transition-colors"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="relative inline-block">
                        <div className="p-2 bg-zinc-100 rounded-full text-zinc-600">
                          <User className="w-5 h-5" />
                        </div>
                        <span className="absolute -bottom-1 -right-1 p-0.5 bg-white rounded-full shadow-xs">
                          {student.gender === "male" ? (
                            <Mars className="w-3.5 h-3.5 text-blue-600" />
                          ) : (
                            <Venus className="w-3.5 h-3.5 text-pink-600" />
                          )}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium text-zinc-900">
                          {student.name}
                        </p>
                        <p className="text-xs text-zinc-400">{student.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 font-mono text-xs">
                    {student.matricNumber}
                  </td>
                  <td className="px-6 py-4 capitalize">{student.gender}</td>
                  <td className="px-6 py-4">
                    <p className="text-xs font-medium text-zinc-900">
                      Level {student.level ?? "N/A"}
                    </p>
                    <p className="text-xs text-zinc-400">
                      {student.department ?? "N/A"}
                    </p>
                  </td>
                  <td className="px-6 py-4">
                    <span className="bg-zinc-100 text-zinc-800 text-xs font-medium px-2.5 py-1 rounded">
                      Juz {student.memorizationJuz ?? "N/A"}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {student.isAssigned ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3" /> Assigned
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        <ShieldAlert className="w-3 h-3" /> Unassigned
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Link
                      href={`/admin/students/${student.id}`}
                      className="text-xs font-semibold text-emerald-600 hover:underline"
                    >
                      View Profile
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {filtered.length === 0 && (
        <p className="text-center text-sm text-zinc-400 py-12">
          {q
            ? `No students match “${query}”.`
            : "No students found for this program."}
        </p>
      )}
    </>
  );
}