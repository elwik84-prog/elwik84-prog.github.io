import HeroSkyBackdrop from "@/Pages/Front/sections/hero/HeroSkyBackdrop";
import { usePage } from "@inertiajs/react";
import "./hero-photo.css";

/** The owner's hero picture, or null while the heroes show the moving sky (Platform > Appearance). */
export const useHeroImage = () => (usePage().props as { heroImage?: string | null }).heroImage ?? null;

export function HeroPhoto({ src }: { src: string }) {
    return <div className="hero-photo" aria-hidden="true"><img src={src} alt="" /></div>;
}

export default function HeroBackdrop() {
    const image = useHeroImage();

    return image ? <HeroPhoto src={image} /> : <HeroSkyBackdrop />;
}
