import connectDB from "@/lib/db";
import Student from "@/models/student.model";
import { getSession } from "@/actions/user.action";
import {
  getStudentApprovedResults,
  getCumulativeResult,
} from "@/actions/assessment.action";
import StudentResultsDashboard from "@/components/StudentResultsDashboard";

export default async function StudentResultsPage() {
  await connectDB();
  const session = await getSession();
  const student = await Student.findOne({ user: session!.user.id })
    .select("_id")
    .lean<any>();
  if (!student) return <div className="p-6">Complete onboarding first.</div>;

  const { data: results } = await getStudentApprovedResults(
    student._id.toString(),
  );

  // Get cumulative for each unique (year, semester)
  const resultsArr: any[] = results ?? [];
  const keys: string[] = Array.from(
    new Set(resultsArr.map((r) => `${r.academicYear}-${r.semester}`)),
  );
  const cumulatives = await Promise.all(
    keys.map(async (key: string) => {
      const [y, s] = key.split("-");
      const res = await getCumulativeResult(
        student._id.toString(),
        Number(y),
        Number(s) as 1 | 2,
      );
      return res.success ? res.data : null;
    }),
  );

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold border-b pb-3 mb-4">My Results</h1>
      <StudentResultsDashboard
        results={results ?? []}
        cumulatives={cumulatives.filter(Boolean) as any[]}
      />
    </div>
  );
}
oolean) as any[]}
      />
    </div>
  );
}
