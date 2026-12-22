"use client";
import React, { useState } from "react";
import { setTutorMeetingLink } from "@/actions/assessment.action";

export default function SetMeetingLinkForm({
  assessmentId,
  tutorId,
  initialLink,
}: {
  assessmentId: string;
  tutorId: string;
  initialLink: string;
}) {
  const [link, setLink] = useState(initialLink);
  const [saved, setSaved] = useState(false);

  const save = async () => {
    await setTutorMeetingLink(assessmentId, tutorId, link);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="border rounded-lg p-3 bg-blue-50 border-blue-200 flex flex-wrap gap-2 items-center">
      <span className="text-xs font-medium text-blue-900">
        Your meeting link for this assessment:
      </span>
      <input
        value={link}
        onChange={(e) => setLink(e.target.value)}
        placeholder="https://meet.google.com/... or whatsapp call link"
        className="flex-1 min-w-[240px] px-3 py-1.5 border rounded text-sm"
      />
      <button
        onClick={save}
        className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded"
      >
        {saved ? "Saved ✓" : "Save"}
      </button>
    </div>
  );
}