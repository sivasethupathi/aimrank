"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "./actions";
import { btn, input } from "@/components/ui";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, { step: "identify" });

  if (state.step === "verify") {
    return (
      <form action={action} className="space-y-4">
        <input type="hidden" name="identifier" value={state.identifier} />
        <input type="hidden" name="next" value={next ?? ""} />
        <p className="text-sm text-slate-600">
          We sent a 6-digit code to <span className="font-medium text-slate-900">{state.masked}</span>.
        </p>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Login code</span>
          <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus required className={`${input} tracking-[0.5em] text-lg`} placeholder="••••••" />
        </label>
        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state.info && <p className="text-sm text-emerald-700">{state.info}</p>}
        <button name="intent" value="verify" disabled={pending} className={`${btn.primary} w-full`}>
          {pending ? "Checking…" : "Log in"}
        </button>
        <button name="intent" value="resend" formNoValidate disabled={pending} className="w-full text-sm text-indigo-600 hover:text-indigo-500">
          Send a new code
        </button>
      </form>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Email or mobile number</span>
        <input name="identifier" defaultValue={state.identifier} autoFocus required className={input} placeholder="you@example.com or 98765 43210" autoComplete="username" />
      </label>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button name="intent" value="send" disabled={pending} className={`${btn.primary} w-full`}>
        {pending ? "Sending…" : "Send login code"}
      </button>
      <p className="text-xs text-slate-500">New here? The same step creates your free account.</p>
    </form>
  );
}
