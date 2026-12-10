import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createUserSchema, USER_ROLES, type CreateUserInput, type UserListItem } from "@medez/shared";
import { apiClient, extractApiErrorMessage } from "../../lib/apiClient";
import { useAuthStore } from "../../stores/authStore";

export function UsersManagementPage() {
  const currentUser = useAuthStore((s) => s.user);
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      email: "",
      password: "",
      name: "",
      phone: "",
      role: "distributor_admin",
      clientId: ""
    }
  });

  const selectedRole = watch("role");

  const loadUsers = async () => {
    try {
      const res = await apiClient.get<{ users: UserListItem[] }>("/admin/users");
      setUsers(res.data.users);
      setError(null);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load users"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  const onCreateUser = async (values: CreateUserInput) => {
    setError(null);
    try {
      const payload: CreateUserInput = {
        ...values,
        clientId: values.role === "pharmacy_client" ? values.clientId : null
      };
      await apiClient.post("/admin/users", payload);
      reset();
      setShowForm(false);
      await loadUsers();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to create user"));
    }
  };

  const toggleStatus = async (target: UserListItem) => {
    setError(null);
    try {
      await apiClient.patch(`/admin/users/${target.id}/status`, { isActive: !target.isActive });
      await loadUsers();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to update user status"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Users &amp; Access Control</h1>
          <p className="mt-1 text-sm text-slate-600">
            Provision distributor administrators or client-scoped pharmacy accounts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700"
        >
          {showForm ? "Cancel" : "Add User"}
        </button>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {showForm ? (
        <form onSubmit={handleSubmit(onCreateUser)} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:grid-cols-2" noValidate>
          <div>
            <label className="block text-sm font-medium text-slate-700">Full Name</label>
            <input {...register("name")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.name ? <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p> : null}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Email</label>
            <input type="email" {...register("email")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.email ? <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p> : null}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Temporary Password</label>
            <input type="password" {...register("password")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.password ? <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p> : null}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Role</label>
            <select {...register("role")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {USER_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role === "distributor_admin" ? "Distributor Admin" : "Pharmacy Client"}
                </option>
              ))}
            </select>
          </div>
          {selectedRole === "pharmacy_client" ? (
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">Client ObjectId</label>
              <input
                {...register("clientId")}
                placeholder="24-char MongoDB Client ID"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.clientId ? <p className="mt-1 text-xs text-rose-600">{errors.clientId.message}</p> : null}
            </div>
          ) : null}
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {isSubmitting ? "Creating..." : "Create User"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading users...</p>
        ) : users.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">No users found.</p>
        ) : (
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{u.name}</td>
                    <td className="px-4 py-3 text-slate-600">{u.email}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          u.isActive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {u.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => void toggleStatus(u)}
                        className="rounded-md border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {u.isActive ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
