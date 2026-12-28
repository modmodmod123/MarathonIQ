import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { getUserId } from "@/lib/auth";
export default async function Layout({ children }: { children: React.ReactNode }) {
  return <><SiteHeader signedIn={Boolean(await getUserId())} /><main id="main">{children}</main><SiteFooter /></>;
}
