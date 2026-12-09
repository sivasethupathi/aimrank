import { input, Field } from "@/components/ui";
import { SubmitButton } from "@/components/admin/submit-button";
import { uploadBatch } from "./actions";

export function UploadForm() {
  return (
    <form action={uploadBatch} className="space-y-4">
      <Field label="Excel file (.xlsx)" hint="Up to 5,000 questions and 10 MB per file.">
        <input type="file" name="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-indigo-700" />
      </Field>
      <Field label="Batch name" hint="Helps you find it later, e.g. “TNPSC Group I · Polity · Phase 2”. Defaults to the file name.">
        <input name="name" className={input} />
      </Field>
      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input type="checkbox" name="createMissingTopics" className="mt-1 accent-indigo-600" />
        <span>Create subjects, topics and concepts that don&apos;t exist yet <span className="text-slate-500">(otherwise those rows are flagged)</span></span>
      </label>
      <SubmitButton pendingText="Checking file…">Upload and check</SubmitButton>
    </form>
  );
}
