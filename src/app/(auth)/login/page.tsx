import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/server/auth";
import { loginAction } from "@/server/actions/auth";
import { ActionForm, TextField } from "@/components/forms";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { reason } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(user.mustChangePassword ? "/change-password" : homeFor(user.roles));
  return (
    <>
      <h2 className="mb-4 text-lg font-semibold">Sign in</h2>
      {reason === "closed" && (
        <p role="status" className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          You were signed out because the system was closed. Please sign in again.
        </p>
      )}
      {reason === "idle" && (
        <p role="status" className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          You were signed out because nothing was done for a while. Sign in again to continue — unsaved marks are still on this device.
        </p>
      )}
      <ActionForm action={loginAction} submitLabel="Sign in" refresh={false}>
        <TextField label="Username" name="username" autoComplete="username" autoCapitalize="none" required autoFocus />
        <TextField label="Password" name="password" type="password" autoComplete="current-password" required />
      </ActionForm>
      <div className="mt-4 text-center text-sm">
        <Link href="/forgot-password" className="text-brand-700 hover:underline">Forgot password?</Link>
      </div>
    </>
  );
}
