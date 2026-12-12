import Link from "next/link";
import connectDB from "@/lib/db";
import Student from "@/models/student.model";
import { generateOSFAMetadata } from "@/lib/metadata";
import ProgramFilter from "@/components/ProgramFilter";
import StudentTable from "@/components/StudentTable";

export const revalidate = 0;

export const metadata = generateOSFAMetadata({
  path: "/admin/students",
  title: "Student Directory | TQP Admin",
  description:
    "Search, filter, and manage all registered students and their current learning progress.",
});

export default async function StudentsDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ program?: string }>;
}) {
  await connectDB();
  const { program = "all" } = await searchParams;

  const students = await Student.find()
    .populate("user", "name email program")
    .lean();

  students.sort((a: any, b: any) =>
    (a.user?.name || "").localeCompare(b.user?.name || ""),
  );

  const filteredStudents =
    program === "all"
      ? students
      : students.filter((student: any) => student.user?.program === program);

  // Serialize to plain objects for the client component
  const rows = filteredStudents.map((s: any) => ({
    id: s._id.toString(),
    name: s.user?.name || "N/A",
    email: s.user?.email || "",
    matricNumber: s.matricNumber || "N/A",
    gender: s.gender || "",
    level: s.level || null,
    department: s.department || null,
    memorizationJuz: s.currentMemorization?.juz ?? null,
    isAssigned: !!s.tutor,
  }));

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex not-md:flex-col not-md:items-start gap-4 items-center justify-between border-b border-zinc-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">
            Students Directory
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Manage all registered student records and group assignments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ProgramFilter />
          <Link
            href="/admin/assignments/batch"
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm px-4 py-2 rounded-lg transition-colors"
          >
            Batch Auto-Assign
          </Link>
        </div>
      </div>

      <StudentTable students={rows} />
    </div>
  );
}