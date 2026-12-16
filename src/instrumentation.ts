export async function register() {
  if (
    !process.env.VERCEL &&
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    const { ensureOpenWaBackgroundRunning } = await import(
      "./lib/openwa-manager"
    );
    // Start OpenWA silently in the background when the local/VPS server boots
    void ensureOpenWaBackgroundRunning();
  }
}
