import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// tailwind.config.js adds `text-small` (13px) and `text-2xs` (11px) to the font-size scale. Unless
// twMerge knows them it reads them as colours, so `text-small ... text-brand` kept only the colour
// and the text fell back to the inherited 16px.
const twMerge = extendTailwindMerge({
    extend: { classGroups: { 'font-size': [{ text: ['small', '2xs'] }] } },
});

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function humanise(value: string | null | undefined): string {
    if (!value) {
        return 'Not set';
    }

    return value
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
