"use client";

import { FormEvent, useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, KeyRound, Loader2, UserRound, X } from "lucide-react";
import { api } from "@/lib/api";
import { useAuthStore } from "@/store/auth";

type Profile = {
  username: string;
  email: string;
  role: string;
  barangay_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  phone_number?: string | null;
  address?: string | null;
};

type SecurityModal = "password" | "login-details" | null;

export default function ProfilePage() {
  const refreshUser = useAuthStore((state) => state.refreshUser);
  const profileQuery = useQuery({
    queryKey: ["my-profile"],
    queryFn: () => api.get<Profile>("/api/auth/me").then((response) => response.data),
  });

  const [form, setForm] = useState({
    username: "", email: "", first_name: "", last_name: "", phone_number: "", address: "",
  });
  const [securityModal, setSecurityModal] = useState<SecurityModal>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!profileQuery.data) return;
    setForm({
      username: profileQuery.data.username || "",
      email: profileQuery.data.email || "",
      first_name: profileQuery.data.first_name || "",
      last_name: profileQuery.data.last_name || "",
      phone_number: profileQuery.data.phone_number || "",
      address: profileQuery.data.address || "",
    });
  }, [profileQuery.data]);

  const updateProfile = useMutation({
    mutationFn: (payload: Record<string, string>) => api.patch<Profile>("/api/auth/me", payload),
    onSuccess: async () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSecurityModal(null);
      setError("");
      setMessage("Your profile was updated.");
      await Promise.all([refreshUser(), profileQuery.refetch()]);
    },
    onError: (err: any) => {
      const detail = err?.response?.data?.detail;
      setMessage("");
      setError(detail === "INVALID_PASSWORD"
        ? "Current password is incorrect."
        : detail === "CURRENT_PASSWORD_REQUIRED"
        ? "Enter your current password to change your username or email."
        : detail || "Could not update your profile. Please try again.");
    },
  });

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    const oldProfile = profileQuery.data;
    const credentialChanged = form.username.trim() !== oldProfile?.username || form.email.trim().toLowerCase() !== oldProfile?.email?.toLowerCase();
    if (credentialChanged) {
      setSecurityModal("login-details");
      return;
    }
    updateProfile.mutate({ ...form });
  }

  function submitSecurity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (securityModal === "password") {
      if (newPassword !== confirmPassword) {
        setError("New password and confirmation do not match.");
        return;
      }
      if (newPassword.length < 8) {
        setError("New password must be at least 8 characters.");
        return;
      }
      updateProfile.mutate({
        ...form,
        current_password: currentPassword,
        new_password: newPassword,
      });
      return;
    }
    updateProfile.mutate({
      ...form,
      current_password: currentPassword,
    });
  }

  function closeSecurityModal() {
    if (updateProfile.isPending) return;
    setSecurityModal(null);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError("");
  }

  return (
    <main className="admin-container mx-auto max-w-3xl space-y-6">
      <header className="admin-page-header">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">Account</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">My Profile</h1>
          <p className="mt-1 text-sm text-slate-600">Manage your personal information and account security.</p>
        </div>
      </header>

      <section className="admin-glass-panel p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3 border-b border-slate-200 pb-5">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700"><UserRound className="h-5 w-5" /></div>
          <div>
            <h2 className="font-bold text-slate-900">Personal information</h2>
            <p className="text-sm text-slate-500">Role and barangay assignment are managed by the Super Admin.</p>
          </div>
        </div>

        {profileQuery.isLoading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Loading profile…</div>
        ) : profileQuery.isError ? (
          <p className="py-6 text-sm text-red-700">Could not load your profile. Refresh the page to try again.</p>
        ) : (
          <form onSubmit={saveProfile} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-slate-700">First name
                <input required maxLength={100} value={form.first_name} onChange={(event) => setForm({ ...form, first_name: event.target.value })} className="admin-interactive-input mt-2 w-full rounded-lg px-3 py-2.5 font-normal" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">Last name
                <input required maxLength={100} value={form.last_name} onChange={(event) => setForm({ ...form, last_name: event.target.value })} className="admin-interactive-input mt-2 w-full rounded-lg px-3 py-2.5 font-normal" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">Username
                <input required minLength={3} maxLength={80} value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} className="admin-interactive-input mt-2 w-full rounded-lg px-3 py-2.5 font-normal" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">Email
                <input required type="email" maxLength={255} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="admin-interactive-input mt-2 w-full rounded-lg px-3 py-2.5 font-normal" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">Phone number
                <input type="tel" maxLength={40} value={form.phone_number} onChange={(event) => setForm({ ...form, phone_number: event.target.value })} className="admin-interactive-input mt-2 w-full rounded-lg px-3 py-2.5 font-normal" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">Address
                <input maxLength={255} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} className="admin-interactive-input mt-2 w-full rounded-lg px-3 py-2.5 font-normal" />
              </label>
              <label className="block text-sm font-semibold text-slate-700">Role
                <input readOnly value={profileQuery.data?.role?.replace("_", " ") || ""} className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-normal capitalize text-slate-500" />
              </label>
              {profileQuery.data?.barangay_name && (
                <label className="block text-sm font-semibold text-slate-700">Assigned barangay
                  <input readOnly value={profileQuery.data.barangay_name} className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-normal text-slate-500" />
                </label>
              )}
            </div>

            {message && <p role="status" className="flex items-center gap-2 text-sm font-medium text-emerald-700"><CheckCircle2 className="h-4 w-4" />{message}</p>}
            {error && !securityModal && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}

            <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <button type="button" onClick={() => { setError(""); setSecurityModal("password"); }} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                <KeyRound className="h-4 w-4" /> Change password
              </button>
              <button type="submit" disabled={updateProfile.isPending} className="admin-action-btn-primary inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-60">
                {updateProfile.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Save profile
              </button>
            </div>
          </form>
        )}
      </section>

      {securityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) closeSecurityModal(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="security-modal-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl sm:p-7">
            <div className="mb-5 flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 id="security-modal-title" className="text-lg font-bold text-slate-900">{securityModal === "password" ? "Change password" : "Confirm login detail changes"}</h2>
                <p className="mt-1 text-sm text-slate-500">{securityModal === "password" ? "Enter your current password and choose a new one." : "Enter your current password to update your username or email."}</p>
              </div>
              <button type="button" onClick={closeSecurityModal} aria-label="Close dialog" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X className="h-5 w-5" /></button>
            </div>

            <form onSubmit={submitSecurity} className="space-y-4">
              <label className="block text-sm font-semibold text-slate-700">Current password
                <input required autoFocus type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="admin-interactive-input mt-1.5 w-full rounded-lg px-3 py-2.5 font-normal" />
              </label>
              {securityModal === "password" && (
                <>
                  <label className="block text-sm font-semibold text-slate-700">New password
                    <input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="admin-interactive-input mt-1.5 w-full rounded-lg px-3 py-2.5 font-normal" />
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">Confirm new password
                    <input required minLength={8} maxLength={128} type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="admin-interactive-input mt-1.5 w-full rounded-lg px-3 py-2.5 font-normal" />
                  </label>
                </>
              )}
              {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button type="button" onClick={closeSecurityModal} disabled={updateProfile.isPending} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={updateProfile.isPending} className="admin-action-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-60">
                  {updateProfile.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  {securityModal === "password" ? "Update password" : "Confirm changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
