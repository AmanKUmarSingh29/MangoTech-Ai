"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  UserCog,
  Camera,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  ShieldCheck,
  MailCheck,
  CalendarDays,
  Save,
  X,
  IdCard,
} from "lucide-react";

interface Profile {
  id: number;
  name: string;
  email: string;
  avatarUrl: string | null;
  bio: string | null;
  emailVerified: boolean;
  createdAt: string | Date;
}

type Toast = { kind: "success" | "error"; text: string } | null;

const MAX_AVATAR_FILE = 2 * 1024 * 1024; // 2MB source file

export default function ProfilePage() {
  const router = useRouter();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<Toast>(null);

  // Edit profile
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Change password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  // Delete account
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);

  const [verifying, setVerifying] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const notify = useCallback((kind: "success" | "error", text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 5000);
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/profile", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      if (data.user) {
        setProfile(data.user);
        setName(data.user.name);
        setEmail(data.user.email);
        setBio(data.user.bio ?? "");
        setAvatarUrl(data.user.avatarUrl ?? null);
      }
    } catch {
      notify("error", "Could not load your profile");
    } finally {
      setLoading(false);
    }
  }, [notify, router]);

  useEffect(() => {
    load();
  }, [load]);

  // ── Avatar: read → downscale in canvas → data URL ─────────────────
  const handleAvatar = (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("error", "Please choose an image file (PNG or JPG)");
      return;
    }
    if (file.size > MAX_AVATAR_FILE) {
      notify("error", "Image is too large (max 2MB)");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Centre-crop to a square
        const min = Math.min(img.width, img.height);
        const sx = (img.width - min) / 2;
        const sy = (img.height - min) / 2;
        ctx.drawImage(img, sx, sy, min, min, 0, 0, size, size);

        setAvatarUrl(canvas.toDataURL("image/jpeg", 0.85));
        notify("success", "Avatar updated — remember to save your profile");
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          bio,
          avatarUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Could not save your profile");
        return;
      }
      setProfile(data.user);
      notify(
        "success",
        data.emailChanged
          ? "Profile saved. Please verify your new email address."
          : "Profile saved"
      );
      router.refresh();
    } catch {
      notify("error", "Network error while saving");
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      notify("error", "New passwords do not match");
      return;
    }
    if (newPassword.length < 8) {
      notify("error", "New password must be at least 8 characters");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Could not change the password");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notify("success", "Password changed — other devices were signed out");
    } catch {
      notify("error", "Network error while changing password");
    } finally {
      setSavingPassword(false);
    }
  };

  const resendVerification = async () => {
    setVerifying(true);
    try {
      const res = await fetch("/api/auth/resend-verification", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Could not send the verification email");
        return;
      }
      if (data.verificationUrl) {
        notify("success", "Verification link generated — opening it now…");
        router.push(data.verificationUrl);
      } else {
        notify("success", "Verification email sent — check your inbox");
      }
    } catch {
      notify("error", "Network error");
    } finally {
      setVerifying(false);
    }
  };

  const deleteAccount = async () => {
    if (deleteConfirm !== "DELETE") {
      notify("error", 'Type DELETE exactly to confirm');
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch("/api/profile", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePassword, confirm: deleteConfirm }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Could not delete the account");
        setDeleting(false);
        return;
      }
      router.push("/login?deleted=1");
      router.refresh();
    } catch {
      notify("error", "Network error");
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="animate-spin text-mango" size={40} />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="p-8 text-center text-slate-400">Profile unavailable.</div>
    );
  }

  const dirty =
    name !== profile.name ||
    email !== profile.email ||
    bio !== (profile.bio ?? "") ||
    avatarUrl !== profile.avatarUrl;

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto animate-fade-in">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-20 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-2xl animate-slide-up ${
            toast.kind === "success"
              ? "bg-green-500/10 border-green-500/30 text-green-400"
              : "bg-red-500/10 border-red-500/30 text-red-400"
          }`}
        >
          {toast.kind === "success" ? (
            <CheckCircle2 size={17} />
          ) : (
            <AlertCircle size={17} />
          )}
          <span className="text-sm font-medium">{toast.text}</span>
        </div>
      )}

      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
          <UserCog className="text-mango" size={30} />
          Profile &amp; Account
        </h1>
        <p className="text-slate-400">
          Manage your identity, avatar, password and account security.
        </p>
      </div>

      {/* Account summary */}
      <div className="bg-dark-card border border-dark-border rounded-2xl p-6 mb-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div className="relative group">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={profile.name}
                className="w-24 h-24 rounded-2xl object-cover border border-mango/30 shadow-lg shadow-mango/10"
              />
            ) : (
              <div className="w-24 h-24 rounded-2xl gradient-mango flex items-center justify-center text-black text-3xl font-bold shadow-lg shadow-mango/20">
                {profile.name
                  .split(" ")
                  .map((n) => n[0])
                  .filter(Boolean)
                  .join("")
                  .toUpperCase()
                  .slice(0, 2)}
              </div>
            )}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="absolute inset-0 rounded-2xl bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
              aria-label="Change avatar"
            >
              <Camera size={22} className="text-white" />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleAvatar(e.target.files?.[0])}
            />
          </div>

          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-bold truncate">{profile.name}</h2>
            <p className="text-sm text-slate-400 truncate">{profile.email}</p>
            <div className="flex flex-wrap items-center gap-3 mt-3 text-xs">
              <span className="flex items-center gap-1.5 text-slate-500">
                <CalendarDays size={13} />
                Joined{" "}
                {new Date(profile.createdAt).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </span>
              <span className="flex items-center gap-1.5 text-slate-500">
                <IdCard size={13} />
                Account #{profile.id}
              </span>
              <span
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium ${
                  profile.emailVerified
                    ? "bg-green-400/10 text-green-400"
                    : "bg-amber-400/10 text-amber-400"
                }`}
              >
                <ShieldCheck size={13} />
                {profile.emailVerified ? "Email verified" : "Email not verified"}
              </span>
            </div>
          </div>

          {!profile.emailVerified && (
            <button
              onClick={resendVerification}
              disabled={verifying}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-mango/10 border border-mango/25 text-mango text-sm font-medium hover:bg-mango/20 transition-colors disabled:opacity-50"
            >
              {verifying ? (
                <Loader2 className="animate-spin" size={15} />
              ) : (
                <MailCheck size={15} />
              )}
              Resend verification
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Edit profile */}
        <form
          onSubmit={saveProfile}
          className="bg-dark-card border border-dark-border rounded-2xl p-6"
        >
          <h3 className="font-semibold text-lg mb-5">Edit profile</h3>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Full name
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-dark border border-dark-border focus:border-mango rounded-xl px-4 py-3 text-sm outline-none transition-colors"
                required
                minLength={2}
                maxLength={80}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Email address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-dark border border-dark-border focus:border-mango rounded-xl px-4 py-3 text-sm outline-none transition-colors"
                required
              />
              {email !== profile.email && (
                <p className="mt-2 text-xs text-amber-400">
                  Changing your email will require re-verification.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Bio <span className="normal-case text-slate-600">(optional)</span>
              </label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                maxLength={280}
                placeholder="What are you studying?"
                className="w-full bg-dark border border-dark-border focus:border-mango rounded-xl px-4 py-3 text-sm outline-none transition-colors resize-none"
              />
              <p className="text-right text-[11px] text-slate-600 mt-1">
                {bio.length}/280
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={!dirty || savingProfile}
                className="flex items-center gap-2 px-5 py-2.5 gradient-mango text-black rounded-xl text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {savingProfile ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <Save size={16} />
                )}
                Save changes
              </button>
              {dirty && (
                <button
                  type="button"
                  onClick={() => {
                    setName(profile.name);
                    setEmail(profile.email);
                    setBio(profile.bio ?? "");
                    setAvatarUrl(profile.avatarUrl);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2.5 text-sm text-slate-400 hover:text-white transition-colors"
                >
                  <X size={15} />
                  Discard
                </button>
              )}
            </div>
          </div>
        </form>

        {/* Change password */}
        <form
          onSubmit={changePassword}
          className="bg-dark-card border border-dark-border rounded-2xl p-6"
        >
          <h3 className="font-semibold text-lg mb-1 flex items-center gap-2">
            <KeyRound size={18} className="text-mango" />
            Change password
          </h3>
          <p className="text-xs text-slate-500 mb-5">
            Changing your password signs out all other devices immediately.
          </p>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Current password
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full bg-dark border border-dark-border focus:border-mango rounded-xl px-4 py-3 text-sm outline-none transition-colors"
                required
                autoComplete="current-password"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                New password
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full bg-dark border border-dark-border focus:border-mango rounded-xl px-4 py-3 text-sm outline-none transition-colors"
                required
                minLength={8}
                autoComplete="new-password"
              />
              <p className="mt-1.5 text-[11px] text-slate-500">
                Min 8 characters with at least one letter and one number.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Confirm new password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full bg-dark border border-dark-border focus:border-mango rounded-xl px-4 py-3 text-sm outline-none transition-colors"
                required
                minLength={8}
                autoComplete="new-password"
              />
              {confirmPassword && newPassword !== confirmPassword && (
                <p className="mt-1.5 text-[11px] text-red-400">
                  Passwords do not match
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={
                savingPassword ||
                !currentPassword ||
                !newPassword ||
                newPassword !== confirmPassword
              }
              className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-dark-hover border border-dark-border hover:border-mango/40 text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {savingPassword ? (
                <Loader2 className="animate-spin text-mango" size={16} />
              ) : (
                <KeyRound size={16} className="text-mango" />
              )}
              Update password
            </button>
          </div>
        </form>
      </div>

      {/* Danger zone */}
      <div className="mt-6 bg-red-500/5 border border-red-500/20 rounded-2xl p-6">
        <h3 className="font-semibold text-lg mb-1 text-red-400 flex items-center gap-2">
          <AlertCircle size={18} />
          Danger zone
        </h3>
        <p className="text-sm text-slate-400 mb-4">
          Deleting your account permanently removes your profile, documents,
          summaries, quizzes, quiz history and every chat conversation. This
          cannot be undone.
        </p>

        {!deleteOpen ? (
          <button
            onClick={() => setDeleteOpen(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl text-sm font-semibold hover:bg-red-500/20 transition-colors"
          >
            <Trash2 size={16} />
            Delete my account
          </button>
        ) : (
          <div className="bg-dark/60 border border-red-500/25 rounded-xl p-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Confirm with your password
              </label>
              <input
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Your current password"
                className="w-full bg-dark border border-dark-border focus:border-red-500/50 rounded-xl px-4 py-3 text-sm outline-none transition-colors"
                autoComplete="current-password"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Type <span className="text-red-400">DELETE</span> to confirm
              </label>
              <input
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="DELETE"
                className="w-full bg-dark border border-dark-border focus:border-red-500/50 rounded-xl px-4 py-3 text-sm outline-none transition-colors"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={deleteAccount}
                disabled={
                  deleting || deleteConfirm !== "DELETE" || !deletePassword
                }
                className="flex items-center gap-2 px-5 py-2.5 bg-red-500 text-white rounded-xl text-sm font-bold hover:bg-red-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {deleting ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <Trash2 size={16} />
                )}
                Permanently delete account
              </button>
              <button
                onClick={() => {
                  setDeleteOpen(false);
                  setDeletePassword("");
                  setDeleteConfirm("");
                }}
                className="px-4 py-2.5 text-sm text-slate-400 hover:text-white transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
