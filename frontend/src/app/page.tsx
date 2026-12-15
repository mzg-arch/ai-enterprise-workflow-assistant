import { BackendStatus } from "@/components/backend-status";

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-16">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">AI Enterprise Workflow Assistant</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Phase 1: project foundation. AI features are introduced in later phases.
        </p>
      </header>

      <BackendStatus />
    </main>
  );
}
