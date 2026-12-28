import type { Metadata } from "next";
import { Plans } from "@/components/billing/plans";
import { FAQS, FaqList, FinalCta, PageIntro, Section } from "@/components/site/parts";
import { loadProducts } from "@/lib/services/products";

export const metadata: Metadata = { title: "Pricing", description: "Start free. Premium and Elite open your whole plan, adaptive training and the AI coach.", alternates: { canonical: "/pricing" } };
const MORE = [{ q: "How do I pay?", a: "By card through Stripe. We never see or store your card details. Prices are in euros." }, { q: "Can I change plan later?", a: "Yes. You can switch, cancel or update your card yourself from the Subscription page." }, { q: "Do I lose my training if I stop paying?", a: "No. Everything you logged stays. You move to the Free plan, which shows the first weeks of a plan and basic charts." }];
export default async function Page() {
  return <><PageIntro title="Simple pricing">Build your full profile and see your plan before you pay anything.</PageIntro><Section className="pt-8 sm:pt-10"><Plans products={await loadProducts()} open={false} /></Section><div className="border-t bg-surface"><Section className="max-w-3xl"><h2 className="mb-6 text-3xl font-bold tracking-tight">About billing</h2><FaqList items={[...MORE, FAQS.find((f) => f.q.startsWith("Can I cancel"))!]} /></Section></div><FinalCta /></>;
}
