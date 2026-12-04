import { BrandLogo } from "./brand-logo";

const API_URL = "https://infinitech-api14.site";

type StaticLogo = { name: string; src: string; slug?: string };

// Static fallback (public/logo). `slug` matches the API brand slug.
const STATIC_LOGOS: StaticLogo[] = [
  {
    name: "Fresh Eco Hygiene",
    src: "/logo/FreshbyEcohygieneLogo.png",
    slug: "fresh-by-eco-hygiene",
  },
  {
    name: "Fresh Eco Pulp",
    src: "/logo/FreshEcopulp.png",
    slug: "fresh-premium-eco-pulp",
  },
  { name: "Fresh", src: "/logo/FreshLogo.png", slug: "fresh" },
  { name: "Kami", src: "/logo/Kami-Logo.png", slug: "kami" },
  { name: "Smart Choice", src: "/logo/Smartchoice.png", slug: "smart-choice" },
  { name: "Vanitá", src: "/logo/NewVanita.png", slug: "vanita" },
  { name: "Harmony", src: "/logo/HarmonyLogo.png", slug: "harmony" },
  { name: "Sweetbaby", src: "/logo/sweetbaby.png", slug: "sweet-baby" },
  { name: "PrimeCare", src: "/logo/Personal-Care.png" },
  {
    name: "Life Defender",
    src: "/logo/LifeDefender.png",
    slug: "life-defender",
  },
  { name: "TeaBiotic", src: "/logo/teabiotic.png" },
  { name: "Fresh Toothbrush", src: "/logo/FreshToothbrush.png" },
  { name: "Eco Hygiene", src: "/logo/ECOHYGIENELOGO.png" },
];

type ApiBrand = {
  slug: string;
  name: string;
  image: string;
  sort_order: number;
  is_active: boolean;
};

type Logo = { name: string; src: string; fallback?: string };

async function getLogos(): Promise<Logo[]> {
  try {
    const res = await fetch(`${API_URL}/api/brands`, {
      next: { revalidate: 300 }, // refresh every 5 min
    });

    if (!res.ok) throw new Error(`Brands API ${res.status}`);

    const json = (await res.json()) as { success: boolean; data: ApiBrand[] };
    const brands = (json.data ?? [])
      .filter((b) => b.is_active && b.image)
      .sort((a, b) => a.sort_order - b.sort_order);

    if (!json.success || brands.length === 0) throw new Error("No brands");

    return brands.map((b) => ({
      name: b.name,
      // API returns relative paths like "/brands/xxx.png"
      src: b.image.startsWith("http") ? b.image : `${API_URL}${b.image}`,
      fallback: STATIC_LOGOS.find((s) => s.slug === b.slug)?.src,
    }));
  } catch {
    // API down / not found -> use the static logos
    return STATIC_LOGOS.map(({ name, src }) => ({ name, src }));
  }
}

export async function BrandStrip() {
  const logos = await getLogos();

  return (
    <section
      id="brands"
      className="border-y border-moss-100 bg-moss-50/60 py-12"
    >
      <div className="container">
        <p className="mb-6 text-center text-xs font-semibold uppercase tracking-wide text-moss-500">
          Look for your favorite brands
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-6">
          {logos.map((brand) => (
            <BrandLogo key={brand.name} {...brand} />
          ))}
        </div>
      </div>
    </section>
  );
}
