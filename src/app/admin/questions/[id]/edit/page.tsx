import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/dal";
import { editorOptions, loadQuestion, rawFromLoaded } from "@/lib/questions/queries";
import { Card, PageHeader } from "@/components/ui";
import { QuestionForm } from "@/components/admin/question-form";

export default async function EditQuestion({ params }: PageProps<"/admin/questions/[id]/edit">) {
  await requirePermission("questions.edit");
  const { id } = await params;
  const q = await loadQuestion(id);
  if (!q) notFound();
  const opts = await editorOptions();
  return (
    <>
      <PageHeader title={`Edit ${q.code}`} description={`Editing from version ${q.versions[0].versionNumber}.`} />
      <Card><QuestionForm defaults={rawFromLoaded(q)} isEdit {...opts} /></Card>
    </>
  );
}
