import { FxProfitCalculator } from "@/components/FxProfitCalculator";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#f5f5f2] px-4 py-8 sm:px-6 sm:py-12 flex items-start justify-center">
      <FxProfitCalculator />
    </main>
  );
}
