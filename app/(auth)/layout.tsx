import Link from "next/link";
import { Wordmark } from "@/components/ui/surface";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-6 sm:py-10">
      <Link href="/" aria-label="Marathon IQ home" className="self-start"><Wordmark /></Link>
      <main id="main" className="my-auto py-10">{children}</main>
    </div>
  );
}
