import { cn } from "@/lib/utils";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/**
 * Lays a product mockup out at one fixed design size, then scales it to
 * whatever space the section's stage has left: down on a laptop, up to
 * `grow` on a big screen so it fills the frame as the concepts do. The
 * mockups are markup and SVG, so a scaled one stays crisp; and because the
 * scale follows the stage, no visual can ever make a section taller than the screen.
 */
export default function FitBox({ width, height, children, className, align = "center", grow = 1.3 }: {
    /** The mockup's design size, in CSS pixels. */
    width: number;
    height: number;
    children: ReactNode;
    className?: string;
    /** Where the scaled mockup sits in the stage horizontally. */
    align?: "start" | "center" | "end";
    /** The most it may scale UP on a big screen. Markup stays crisp; pass 1 for a scene holding a raster image. */
    grow?: number;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(1);

    useLayoutEffect(() => {
        const node = ref.current;
        if (!node) return;
        const fit = () => {
            // Layout size, not the painted box: a FitBox inside a tilted window or a
            // scaled artboard would otherwise shrink its content a second time.
            const w = node.clientWidth, h = node.clientHeight;
            if (w > 0 && h > 0) setScale(Math.min(grow, w / width, h / height));
        };
        fit();
        const observer = new ResizeObserver(fit);
        observer.observe(node);
        return () => observer.disconnect();
    }, [width, height, grow]);

    const x = align === "start" ? "0%" : align === "end" ? "100%" : "50%";

    return (
        <div ref={ref} className={cn("relative h-full w-full min-h-0 min-w-0", className)} data-front-fitbox>
            <div
                className="absolute top-1/2"
                style={{ width, height, left: x, transform: `translate(-${x}, -50%) scale(${scale})`, transformOrigin: `${x} 50%` }}
            >
                {children}
            </div>
        </div>
    );
}
