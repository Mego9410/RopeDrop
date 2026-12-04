import { TabBar } from "@/components/tab-bar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="mx-auto max-w-md px-4 pt-[max(16px,env(safe-area-inset-top))] pb-32 fade-in">{children}</main>
      <TabBar />
    </>
  );
}
