"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { errorMessage } from "@/services/api";
import { toast } from "@/components/ui/toaster";
import { portfolioEnabled } from "./portfolio";
import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/shared/form-field";
import { loginSchema, type LoginFormValues } from "./validators";
import { useLoginSubmit } from "./hooks";

export function LoginForm() {
  const { onSubmit, submitting } = useLoginSubmit();
  const { demo, status } = useAuth();
  const router = useRouter();
  const [openingDemo, setOpeningDemo] = useState(false);
  async function openDemo() {
    setOpeningDemo(true);
    try { await demo(); router.replace("/dashboard"); }
    catch (error) { toast.error(errorMessage(error, "Unable to open the sample workspace")); }
    finally { setOpeningDemo(false); }
  }
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      {status === "loading" && (
        <p role="status" className="rounded-lg border border-outline-variant bg-surface-container p-3 text-body-sm text-on-surface-variant">
          Connecting to the pharmacy service. Free hosting may take a minute to wake up.
        </p>
      )}
      <FormField label="Email" htmlFor="email" error={errors.email?.message} required>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@pharmacy.com"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
      </FormField>

      <FormField label="Password" htmlFor="password" error={errors.password?.message} required>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••"
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? "password-error" : undefined}
            className="pr-12"
            {...register("password")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-on-surface-variant hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </FormField>

      <Button type="submit" className="w-full" loading={submitting} disabled={openingDemo || status === "loading"}>
        <LogIn className="h-4 w-4" />
        Sign in
      </Button>

      {portfolioEnabled ? (
        <div className="space-y-3 border-t border-outline-variant pt-5">
          <Button type="button" variant="outline" className="w-full" onClick={openDemo} loading={openingDemo} disabled={submitting || status === "loading"}>
            Explore sample pharmacy →
          </Button>
          <p className="text-center text-body-sm text-on-surface-variant">No credentials or KYC required. Browse synthetic inventory, analytics, invoices and FEFO cart estimates. Demo data is read-only; no real sales or AI calls.</p>
        </div>
      ) : <p className="text-center font-body-sm text-body-sm text-on-surface-variant">
        New to Stock Easy?{" "}
        <Link href="/register" className="font-semibold text-primary hover:underline">
          Register your pharmacy
        </Link>
      </p>}
    </form>
  );
}
