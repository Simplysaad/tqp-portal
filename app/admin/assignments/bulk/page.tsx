import Link from "next/link";
import { redirect } from "next/navigation";
import connectDB from "@/lib/db";
import "@/models/user.model";
import "@/models/tutor.model";
import "@/models/student.model";
import "@/models/schedule.model";
import "@/models/tutorGroup.model";
import { generateOSFAMetadata } from "@/lib/metadata";
import { getSession } from "@/actions/user.action";
import { getManualBulkAssignmentData } from "@/actions/assignment.action";
import BulkTutorStudentAssignment from "./BulkTutorStudentAssignment";
import { ArrowLeft } from "lucide-react";

export const revalidate = 0;

export const metadata = generateOSFAMetadata({
  path: "/admin/assignments/bulk",
  title: "Bulk Tutor Assignment | TQP Admin",
  description:
    "Assign unassigned students to tutors one by one and review tutor memorization ranges and loads.",
});

export default async function BulkAssignmentsPage() {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  if (session.role !== "admin") {
    redirect("/dashboard");
  }

  await connectDB();
  const result = await getManualBulkAssignmentData();

  if (!result.success || !result.data) {
    return (
      <div className="md:p-8 md:max-w-5xl mx-auto my-8 p-4">
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm">
          {result.message || "Unable to load tutor and student assignment data."}
        </div>
      </div>
    );
  }

  return (
    <div className="md:p-8 md:max-w-7xl mx-auto space-y-4">
      <div className="px-6 pt-4 sm:px-6">
        <Link
          href="/admin/assignments"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Assignment Operations
        </Link>
      </div>
      <BulkTutorStudentAssignment initialData={result.data} />
    </div>
  );
}
