import { CtaSection, ImpactSection, RoadmapSection, TeamSection } from '@/components/site/Closing';
import { ForecastLab } from '@/components/site/ForecastLab';
import { GapSection } from '@/components/site/GapSection';
import { GddLab } from '@/components/site/GddLab';
import { Hero } from '@/components/site/Hero';
import { HowItWorks } from '@/components/site/HowItWorks';
import { NodeSection } from '@/components/site/NodeSection';
import { getDictionary } from '@/lib/i18n';
import { isLocale } from '@/lib/i18n/config';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const dict = getDictionary(locale);

  return (
    <>
      <Hero dict={dict} localeHref={`/${locale}`} />
      <GapSection dict={dict} />
      <HowItWorks dict={dict} />
      <NodeSection dict={dict} />
      <ForecastLab dict={dict} />
      <GddLab dict={dict} />
      <ImpactSection dict={dict} />
      <RoadmapSection dict={dict} />
      <TeamSection dict={dict} />
      <CtaSection dict={dict} localeHref={`/${locale}`} />
    </>
  );
}
