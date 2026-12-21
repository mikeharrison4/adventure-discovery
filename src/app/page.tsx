import { Discovery } from "@/components/discovery/Discovery";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-8 pb-16 sm:pt-12">
        <header className="mb-8">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl uppercase">Find your next adventure</h1>
          <p className="mt-2 text-zinc-600 dark:text-zinc-400">
            Describe the trip you have in mind. We&apos;ll match it to sample trips and explain why each one fits.
          </p>
        </header>
        <Discovery />
      </main>
      <footer className="px-4 py-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
        Sample trips for demonstration. Not real MBA availability or prices.
      </footer>
    </div>
  );
}
