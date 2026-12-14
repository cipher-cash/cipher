import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { Providers } from "../providers";

export const metadata: Metadata = { title: "CIPHER — App" };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <AppShell>{children}</AppShell>
    </Providers>
  );
}
