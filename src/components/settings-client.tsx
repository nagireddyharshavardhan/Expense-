"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Mail,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/dialog";
import { CURRENCY_CONFIG } from "@/lib/format";
import type { AuthenticatedUser } from "@/lib/session";

export function SettingsClient({ user }: { user: AuthenticatedUser }) {
  const router = useRouter();
  const { setTheme } = useTheme();

  const [name, setName] = useState(user.name);
  const [image, setImage] = useState(user.image || "");
  const [currency, setCurrency] = useState(user.currency);
  const [dateFormat, setDateFormat] = useState(user.dateFormat);
  const [themePref, setThemePref] = useState(user.theme || "system");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const [resendingEmail, setResendingEmail] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          image: image.trim() || null,
          currency,
          dateFormat,
          theme: themePref,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error || "Failed saving profile");
        return;
      }
      setTheme(themePref);
      toast.success("Profile and preferences saved");
      router.refresh();
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters");
      return;
    }
    setSavingPassword(true);
    try {
      const { error } = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
      });
      if (error) {
        toast.error(error.message || "Could not change password");
        return;
      }
      toast.success("Password updated");
      setCurrentPassword("");
      setNewPassword("");
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleResendVerification() {
    setResendingEmail(true);
    try {
      const { error } = await authClient.sendVerificationEmail({
        email: user.email,
        callbackURL: "/dashboard",
      });
      if (error) {
        toast.error(error.message || "Could not send verification email");
      } else {
        toast.success("Verification email dispatched (check inbox or server logs).");
      }
    } finally {
      setResendingEmail(false);
    }
  }

  async function handleDeleteAccount() {
    if (deleteConfirmText !== "DELETE") {
      toast.error('Type "DELETE" to confirm account deletion.');
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch("/api/profile", { method: "DELETE" });
      if (!res.ok) {
        toast.error("Failed deleting account");
        return;
      }
      await authClient.signOut();
      toast.success("Your account and all data have been permanently deleted.");
      router.push("/");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AppShell user={user}>
      <div className="space-y-6 max-w-3xl">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Profile & Settings
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage your profile, currency, date format, password, and account security
          </p>
        </div>

        {/* Profile & Preferences */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-4 w-4 text-primary" /> Profile & Preferences
            </CardTitle>
            <CardDescription>
              Customize how Expense++ formats amounts, dates, and appearance
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleProfileSave} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span>{user.email}</span>
                  {user.emailVerified ? (
                    <Badge>
                      <CheckCircle2 className="h-3 w-3 mr-1" /> Verified
                    </Badge>
                  ) : (
                    <Badge variant="warning">Unverified</Badge>
                  )}
                </div>
                {!user.emailVerified && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={resendingEmail}
                    onClick={handleResendVerification}
                  >
                    {resendingEmail && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Verify Email
                  </Button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="s-name">Full Name</Label>
                  <Input
                    id="s-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s-avatar">Avatar URL (optional)</Label>
                  <Input
                    id="s-avatar"
                    placeholder="https://..."
                    value={image}
                    onChange={(e) => setImage(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s-currency">Currency</Label>
                  <Select
                    id="s-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                  >
                    {Object.entries(CURRENCY_CONFIG).map(([code, cfg]) => (
                      <option key={code} value={code}>
                        {cfg.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="s-date">Date Format</Label>
                  <Select
                    id="s-date"
                    value={dateFormat}
                    onChange={(e) => setDateFormat(e.target.value)}
                  >
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  </Select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="s-theme">Theme</Label>
                  <Select
                    id="s-theme"
                    value={themePref}
                    onChange={(e) => setThemePref(e.target.value)}
                  >
                    <option value="system">System Default</option>
                    <option value="light">Light Mode</option>
                    <option value="dark">Dark Mode</option>
                  </Select>
                </div>
              </div>

              <Button type="submit" disabled={savingProfile}>
                {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Preferences
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Change Password */}
        <Card>
          <CardHeader>
            <CardTitle>Change Password</CardTitle>
            <CardDescription>
              Update your password (minimum 8 characters)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-3.5 max-w-md">
              <div className="space-y-1.5">
                <Label htmlFor="cp-cur">Current Password</Label>
                <Input
                  id="cp-cur"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-new">New Password</Label>
                <Input
                  id="cp-new"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <Button type="submit" variant="outline" disabled={savingPassword}>
                {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Danger Zone */}
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-4 w-4" /> Danger Zone
            </CardTitle>
            <CardDescription>
              Permanently delete your account, transactions, budgets, goals, receipts, and bank connections.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="destructive"
              onClick={() => setDeleteModalOpen(true)}
            >
              <Trash2 className="h-4 w-4" /> Delete Account & All Data
            </Button>
          </CardContent>
        </Card>
      </div>

      <Modal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Permanently Delete Account"
        description="This action permanently wipes all your personal records and receipts."
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Type <strong>DELETE</strong> below to confirm permanent deletion of{" "}
            <strong>{user.email}</strong>.
          </p>
          <Input
            placeholder="DELETE"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting || deleteConfirmText !== "DELETE"}
              onClick={handleDeleteAccount}
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm Permanent Deletion
            </Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
