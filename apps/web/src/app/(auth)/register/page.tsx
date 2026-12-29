import type { Metadata } from "next";
import Link from "next/link";
import { portfolioEnabled } from "@/features/auth/portfolio";
import { Pill } from "lucide-react";
import { RegisterForm } from "@/features/auth/register-form";

export const metadata: Metadata = { title: "Register your pharmacy" };

export default function RegisterPage() {
  return (
    <div className="space-y-8 py-6">
      <div className="flex items-center gap-3 lg:hidden">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-on-primary">
          <Pill className="h-5 w-5" />
        </div>
        <p className="font-display text-headline-md font-bold text-primary">Stock Easy</p>
      </div>
      <div className="space-y-1">
        <h1 className="font-display text-headline-lg text-on-surface">Create your pharmacy</h1>
        <p className="font-body-md text-body-md text-on-surface-variant">
          Set up your owner account and pharmacy in under a minute.
        </p>
      </div>
      {portfolioEnabled ? <div className="space-y-4 rounded-xl border border-outline-variant p-5">
        <h2 className="font-display text-headline-sm font-bold">Try the portfolio without KYC</h2>
        <p className="text-body-md text-on-surface-variant">This free hosted demo does not accept Aadhaar, PAN or pharmacy license documents. Use the sample pharmacy to explore the actual product.</p>
        <Link href="/login" className="font-semibold text-primary underline">Go to demo sign-in →</Link>
      </div> : <RegisterForm />}
    </div>
  );
}
