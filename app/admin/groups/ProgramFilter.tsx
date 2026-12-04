"use client";

import { useRouter, useSearchParams } from "next/navigation";

export default function ProgramFilter() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const program = searchParams.get("program") || "all";

  return (
    <select
      value={program}
      onChange={(e) => {
        const value = e.target.value;
        if (value === "all") {
          router.push("/admin/groups");
        } else {
          router.push(`/admin/groups?program=${value}`);
        }
      }}
      className="bg-white border border-zinc-200 rounded-lg text-sm font-medium text-zinc-700 px-3 py-2 outline-none"
    >
      <option value="all">All Programs</option>
      <option value="normal">Normal</option>
      <option value="beginner">Beginner</option>
    </select>
  );
}