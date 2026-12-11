import Link from "next/link";

export const metadata = { title: "Privacy notice" };

export default function Page() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <Link href="/" className="text-sm text-indigo-600">← PublicExam</Link>
      <h1 className="mt-4 text-2xl font-semibold">Privacy notice</h1>
      <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        Draft placeholder. The final text must be reviewed by a lawyer before launch, including obligations under the
        Digital Personal Data Protection Act, 2023.
      </p>
    </main>
  );
}
