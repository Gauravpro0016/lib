import { Suspense } from "react";
import { PhonePeCallbackClient } from "@/components/PhonePeCallbackClient";

function CallbackLoading() {
  return (
    <main className="mx-auto flex min-h-[75dvh] w-full max-w-lg flex-col justify-center px-4 py-12">
      <div className="glass-pod rounded-[24px] p-8 text-center">
        <p className="font-mono-code text-xs uppercase tracking-[0.14em] text-[#6d6554]">
          Connecting to PhonePe Verification…
        </p>
      </div>
    </main>
  );
}

export default function PhonePeCallbackPage() {
  return (
    <Suspense fallback={<CallbackLoading />}>
      <PhonePeCallbackClient />
    </Suspense>
  );
}
