import { requireCandidate } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { LANGUAGES } from "@/lib/questions/constants";
import { formatDateTime } from "@/lib/format";
import { btn, Card, Field, Flash, input } from "@/components/ui";
import { signOutOtherDevices, updateProfile } from "./actions";

export const metadata = { title: "Profile" };

export default async function ProfilePage({ searchParams }: PageProps<"/profile">) {
  const user = await requireCandidate();
  const sp = await searchParams;
  const [profile, regs, categories, sessions] = await Promise.all([
    db.candidateProfile.findUnique({ where: { userId: user.id } }),
    db.candidateExamRegistration.findMany({ where: { userId: user.id }, select: { examId: true } }),
    db.examCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { exams: { where: { isActive: true }, orderBy: { name: "asc" } } } }),
    db.session.findMany({ where: { userId: user.id, revokedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } }),
  ]);
  const chosen = new Set(regs.map((r) => r.examId));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Your profile</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <Card>
        <form action={updateProfile} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name"><input name="name" defaultValue={user.name} required className={input} /></Field>
            <Field label="Preferred language">
              <select name="language" defaultValue={profile?.preferredLanguage ?? "en"} className={input}>
                {Object.entries(LANGUAGES).map(([c, n]) => <option key={c} value={c}>{n}</option>)}
              </select>
            </Field>
            <Field label="Email"><input disabled value={user.email ?? "Not added"} className={`${input} bg-slate-50`} /></Field>
            <Field label="Mobile"><input disabled value={user.mobile ?? "Not added"} className={`${input} bg-slate-50`} /></Field>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-700">Exams you are preparing for</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {categories.flatMap((c) =>
                c.exams.map((e) => (
                  <label key={e.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm has-[:checked]:border-indigo-500 has-[:checked]:bg-indigo-50">
                    <input type="checkbox" name="examIds" value={e.id} defaultChecked={chosen.has(e.id)} className="accent-indigo-600" />
                    {e.name}
                  </label>
                )),
              )}
            </div>
          </fieldset>
          <details className="rounded-lg border border-slate-200 p-4">
            <summary className="cursor-pointer text-sm font-medium text-slate-700">Optional details</summary>
            <p className="mt-2 text-xs text-slate-500">These help us compare like with like later. You can leave them empty.</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field label="State"><input name="state" defaultValue={profile?.state ?? ""} className={input} /></Field>
              <Field label="Education"><input name="education" defaultValue={profile?.education ?? ""} className={input} /></Field>
              <Field label="Employment status"><input name="employmentStatus" defaultValue={profile?.employmentStatus ?? ""} className={input} /></Field>
              <Field label="Coaching institute"><input name="coachingInstitute" defaultValue={profile?.coachingInstitute ?? ""} className={input} /></Field>
            </div>
          </details>
          <button className={btn.primary}>Save profile</button>
        </form>
      </Card>

      <Card>
        <h2 className="font-semibold">Devices signed in</h2>
        <ul className="mt-2 divide-y divide-slate-100 text-sm">
          {sessions.map((s) => (
            <li key={s.id} className="py-2 text-slate-600">{s.userAgent?.slice(0, 80) ?? "Unknown device"} · since {formatDateTime(s.createdAt)}</li>
          ))}
        </ul>
        <form action={signOutOtherDevices} className="mt-3"><button className={btn.secondary}>Sign out of other devices</button></form>
      </Card>

      <Card>
        <h2 className="font-semibold">Your data</h2>
        <p className="mt-1 text-sm text-slate-600">Download everything PublicExam stores about you. To delete your account, write to support; deletion requests are handled under the privacy notice.</p>
        <a href="/api/me/export" className={`${btn.secondary} mt-3`}>Download my data</a>
      </Card>
    </div>
  );
}
