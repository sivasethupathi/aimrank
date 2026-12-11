import Link from "next/link";
import { requirePermission } from "@/lib/auth/dal";
import { editorOptions } from "@/lib/questions/queries";
import { btn, Card, PageHeader } from "@/components/ui";
import { QuestionForm } from "@/components/admin/question-form";

export const metadata = { title: "New question" };

export default async function NewQuestion() {
  await requirePermission("questions.edit");
  const opts = await editorOptions();
  return (
    <>
      <PageHeader title="New question" description="For one-off questions. For many questions, use an Excel upload." actions={<Link href="/admin/imports" className={btn.secondary}>Excel upload</Link>} />
      <Card><QuestionForm defaults={{}} isEdit={false} {...opts} /></Card>
    </>
  );
}
