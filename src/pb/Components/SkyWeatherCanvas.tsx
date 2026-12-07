import { startSkyWeatherLayer, type WeatherLayer } from "@/Components/sky-weather";
import { useMotionEnabled } from "@/hooks/useMotionEnabled";
import { useNightSky } from "@/hooks/useNightSky";
import { getSkyWeather, startSkyWeather, subscribeSkyWeather } from "@/lib/skyWeather";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * The weather over the sky (sky-weather.ts): London's clouds, fog, rain,
 * snow and lightning from MET Norway, through lib/skyWeather.ts. Mounted
 * only while there is weather to draw, so a clear sky costs nothing, and
 * still with reduced motion. It fades in once its first frame is up.
 */
export default function SkyWeatherCanvas() {
    useEffect(() => startSkyWeather(), []);
    const weather = useSyncExternalStore(subscribeSkyWeather, getSkyWeather, getSkyWeather);
    const visible = weather.cover > 0.02 || weather.rain > 0 || weather.snow > 0 || weather.fog > 0;
    return visible ? <Layer /> : null;
}

function Layer() {
    const ref = useRef<HTMLCanvasElement | null>(null);
    const layer = useRef<WeatherLayer | null>(null);
    const [ready, setReady] = useState(false);
    const motion = useMotionEnabled();
    const night = useNightSky();
    const weather = useSyncExternalStore(subscribeSkyWeather, getSkyWeather, getSkyWeather);

    useEffect(() => {
        const canvas = ref.current;
        if (!canvas) return;
        layer.current = startSkyWeatherLayer(canvas, { animate: motion, onReady: () => setReady(true) });
        return () => {
            layer.current?.stop();
            layer.current = null;
        };
    }, [motion]);

    useEffect(() => {
        layer.current?.set(weather, night);
    }, [weather, night, motion]);

    return <canvas ref={ref} className="sky-weather" data-ready={ready || undefined} data-kind={weather.kind} aria-hidden="true" />;
}
