"use client";

import { useFormStatus } from "react-dom";
import { btn } from "@/components/ui";

export function SubmitButton({ children, pendingText, variant = "primary", confirm }: { children: React.ReactNode; pendingText?: string; variant?: keyof typeof btn; confirm?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className={btn[variant]}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending ? (pendingText ?? "Working…") : children}
    </button>
  );
}
