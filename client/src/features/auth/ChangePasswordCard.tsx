import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { changePasswordSchema, type ChangePasswordInput } from "@medez/shared";
import { useNavigate } from "react-router-dom";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";
import { useAuthStore } from "../../stores/authStore";

export function ChangePasswordCard() {
  const navigate = useNavigate();
  const clearSession = useAuthStore((s) => s.clearSession);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: ""
    }
  });

  const onSubmit = async (values: ChangePasswordInput) => {
    setError(null);
    setSuccess(null);
    try {
      await apiClient.post("/auth/change-password", values);
      reset();
      setSuccess("Password updated. Redirecting to sign in with your new password...");
      setTimeout(() => {
        clearSession();
        navigate("/login", { replace: true });
      }, 1200);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to update password"));
    }
  };

  return (
    <div className="max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <h2 className="text-lg font-semibold text-slate-900">Change Password</h2>
      <p className="mt-1 text-sm text-slate-500">
        Updating your password revokes active refresh sessions across devices.
      </p>

      {error ? (
        <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {success ? (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {success}
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
        <div>
          <label htmlFor="currentPassword" className="block text-sm font-medium text-slate-700">
            Current Password
          </label>
          <input
            id="currentPassword"
            type="password"
            {...register("currentPassword")}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          />
          {errors.currentPassword ? (
            <p className="mt-1 text-xs text-rose-600">{errors.currentPassword.message}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="newPassword" className="block text-sm font-medium text-slate-700">
            New Password
          </label>
          <input
            id="newPassword"
            type="password"
            {...register("newPassword")}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          />
          {errors.newPassword ? (
            <p className="mt-1 text-xs text-rose-600">{errors.newPassword.message}</p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {isSubmitting ? "Updating..." : "Update Password"}
        </button>
      </form>
    </div>
  );
}
