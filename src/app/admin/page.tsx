import { Suspense } from "react";
import { getAdminSession, isAdminConfigured } from "@/lib/admin-auth";
import { AdminPortalClient } from "@/components/admin/AdminPortalClient";

async function AdminSessionGate() {
  const configured = isAdminConfigured();
  const session = await getAdminSession();

  return (
    <AdminPortalClient
      initialSession={{
        configured,
        authenticated: Boolean(session),
        username: session?.sub ?? null,
      }}
    />
  );
}

function AdminBootFallback() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-12">
      <div className="glass-pod rounded-[24px] p-8 text-center">
        <div className="font-mono-code text-xs uppercase tracking-[0.14em] text-[#6d6554]">
          Verifying Admin Session…
        </div>
      </div>
    </main>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminBootFallback />}>
      <AdminSessionGate />
    </Suspense>
  );
}
