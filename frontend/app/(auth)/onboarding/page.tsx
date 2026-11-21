"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuthStore } from "@/store/auth";

export default function AccountOnboardingPage() {
  const router = useRouter();
  const { user, refreshUser } = useAuthStore();
  const [step, setStep] = useState<"loading" | "password" | "profile">("loading");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem("access_token")) {
      router.replace("/login");
      return;
    }
    if (!user) {
      refreshUser().catch(() => router.replace("/login"));
      return;
    }
    if (!user.must_change_password && user.profile_completed !== false) {
      router.replace("/dashboard");
      return;
    }
    setFirstName(user.first_name || "");
    setLastName(user.last_name || "");
    setPhoneNumber(user.phone_number || "");
    setAddress(user.address || "");
    setStep(user.must_change_password ? "password" : "profile");
  }, [user, refreshUser, router]);

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api.post("/api/auth/onboarding/password", {
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      await refreshUser();
      setStep("profile");
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Could not update the password.");
    } finally {
      setSaving(false);
    }
  }

  async function submitProfile(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api.post("/api/auth/onboarding/profile", {
        first_name: firstName,
        last_name: lastName,
        phone_number: phoneNumber,
        address,
      });
      await refreshUser();
      router.replace("/dashboard");
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Could not save your personal information.");
    } finally {
      setSaving(false);
    }
  }

  if (step === "loading") return <main className="grid min-h-dvh place-items-center bg-emerald-50 text-emerald-900">Loading account setup…</main>;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-green-100 p-5">
      <section className="w-full max-w-lg rounded-2xl border border-emerald-100 bg-white p-7 shadow-xl sm:p-9">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">Cabadbaran City Health Office</p>
        <h1 className="mt-3 text-2xl font-extrabold text-slate-900">Set up your account</h1>
        <p className="mt-2 text-sm text-slate-600">
          {step === "password"
            ? "Choose a new password before continuing to your personal information."
            : "Complete your personal information before entering the dashboard."}
        </p>

        {error && <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        {step === "password" ? (
          <form onSubmit={submitPassword} className="mt-6 space-y-4">
            <label className="block text-sm font-semibold text-slate-700">
              New password
              <input required minLength={8} type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" />
            </label>
            <label className="block text-sm font-semibold text-slate-700">
              Confirm new password
              <input required minLength={8} type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" />
            </label>
            <button disabled={saving} className="w-full rounded-lg bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60">{saving ? "Saving…" : "Set new password"}</button>
          </form>
        ) : (
          <form onSubmit={submitProfile} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-slate-700">First name<input required maxLength={100} value={firstName} onChange={(e) => setFirstName(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" /></label>
              <label className="block text-sm font-semibold text-slate-700">Last name<input required maxLength={100} value={lastName} onChange={(e) => setLastName(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" /></label>
            </div>
            <label className="block text-sm font-semibold text-slate-700">Phone number<input required minLength={7} maxLength={40} type="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" /></label>
            <label className="block text-sm font-semibold text-slate-700">Address<input maxLength={255} value={address} onChange={(e) => setAddress(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" /></label>
            <button disabled={saving} className="w-full rounded-lg bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60">{saving ? "Saving…" : "Save profile and continue"}</button>
          </form>
        )}
      </section>
    </main>
  );
}
