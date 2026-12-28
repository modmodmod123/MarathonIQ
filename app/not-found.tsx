import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/ui/surface";
export default function NotFound() { return <main id="main" className="wrap-page flex min-h-dvh flex-col items-start justify-center"><Link href="/" aria-label="Marathon IQ home"><Wordmark /></Link><h1 className="mt-10 display max-w-4xl text-[clamp(42px,8vw,112px)]">This page took a wrong turn</h1><p className="mt-3 text-lg text-soft">It may have moved, or a newer plan may have replaced that session.</p><div className="mt-8 flex gap-3"><Button asChild><Link href="/app/dashboard">Go to my dashboard</Link></Button><Button variant="secondary" asChild><Link href="/">Home page</Link></Button></div></main>; }
