import { ParticleHero } from "@/components/site/ParticleHero/ParticleHero";
import { SelectedWork } from "@/components/site/SelectedWork/SelectedWork";
import { SiteFooter } from "@/components/site/SiteFooter/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader/SiteHeader";

export default function Home() {
  return (
    <>
      <SiteHeader current="home" overlay />

      <main>
        <ParticleHero />
        <SelectedWork />
      </main>

      <SiteFooter />
    </>
  );
}
