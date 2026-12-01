import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Closing } from "@/components/home/Closing";
import { PageHero } from "@/components/work/PageHero";
import { WorkStack } from "@/components/work/WorkStack";
import { tr } from "@/content/home";
import { launch } from "@/content/launch";
import { workPage } from "@/content/pages";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/proyectos">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const description = `${tr(workPage.title, locale)}. ${tr(workPage.intro.before, locale)}${tr(workPage.intro.strong, locale)}${tr(workPage.intro.after, locale)}`;
  // kept out of search engines until it launches (src/content/launch.ts)
  return pageMetadata({ href: "/proyectos", locale, title: t("workTitle"), description, index: launch.workPage });
}

/** /proyectos · /en/work (P5): hero → card stack → closing CTA (the text list was removed: same projects twice, user 2026-11-25). */
export default async function WorkPage({ params }: PageProps<"/[locale]/proyectos">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <PageHero
        label={tr(workPage.label, locale)}
        titleLines={[tr(workPage.title, locale)]}
        pills={workPage.pills.map((p) => tr(p, locale))}
        intro={
          <p>
            {tr(workPage.intro.before, locale)}
            <strong className="text-accent-text">{tr(workPage.intro.strong, locale)}</strong>
            {tr(workPage.intro.after, locale)}
          </p>
        }
      />
      <WorkStack />
      <Closing />
    </>
  );
}
