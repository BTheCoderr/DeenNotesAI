import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "@/components/auth/SignupForm";

export const metadata: Metadata = { title: "Create your account" };

export default function SignupPage() {
  return (
    <AuthShell
      title="Create your free account"
      intro="It takes an email and a password. Use the same account here and in the iPhone app."
      aside={{
        title: "What your account gives you",
        points: [
          "Five free AI reflections, shaped from notes you wrote",
          "The reflections you make with AI, here and on your iPhone",
          "Quran reading, prayer times and your own notes, always free",
        ],
      }}
    >
      <Suspense fallback={<div className="h-72" />}>
        <SignupForm />
      </Suspense>
    </AuthShell>
  );
}
