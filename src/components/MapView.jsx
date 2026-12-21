// Ride detail map (MapTiler vector style drawn with MapLibre).
// Centres on the trailhead and drops a pin labelled with the trail's name.
// Without a MapTiler key, or where MapTiler can't be reached (e.g. the
// claude.ai preview), the placeholder image from the wireframe is shown.
import { useEffect, useRef, useState } from 'react';
import { MAPTILER_KEY, MAPTILER_STYLE } from '../config.js';

const PIN = `<svg width="30" height="40" viewBox="0 0 30 40" aria-hidden="true"><path d="M15 39s13-13.3 13-23.5A13 13 0 0 0 2 15.5C2 25.7 15 39 15 39z" fill="#c43d00" stroke="#fff" stroke-width="2"/><circle cx="15" cy="15.5" r="5" fill="#fff"/></svg>`;

export default function MapView({ lat, lon, name }) {
  const box = useRef(null);
  const [failed, setFailed] = useState(!MAPTILER_KEY || lat == null || lon == null);

  useEffect(() => {
    if (failed) return;
    let map; let gone = false;
    const timer = setTimeout(() => !gone && !map?.loaded() && setFailed(true), 8000);
    import('maplibre-gl').then(async (mod) => {
      const maplibregl = mod.default || mod;
      await import('maplibre-gl/dist/maplibre-gl.css');
      if (gone) return;
      map = new maplibregl.Map({
        container: box.current,
        style: `${MAPTILER_STYLE}?key=${encodeURIComponent(MAPTILER_KEY)}`,
        center: [lon, lat], zoom: 14, attributionControl: { compact: true },
        cooperativeGestures: false, dragRotate: false, pitchWithRotate: false,
      });
      map.touchZoomRotate.disableRotation();
      map.on('error', (e) => { if (!map.loaded() && /style|Failed|fetch|401|403/i.test(String(e?.error?.message || ''))) setFailed(true); });
      map.on('load', () => clearTimeout(timer));
      const el = document.createElement('div');
      el.className = 'pin'; el.innerHTML = PIN; el.setAttribute('aria-label', `${name} trailhead`);
      const tag = document.createElement('span'); tag.textContent = name; el.appendChild(tag);
      new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([lon, lat]).addTo(map);
    }).catch(() => setFailed(true));
    return () => { gone = true; clearTimeout(timer); map?.remove(); };
  }, [lat, lon, name, failed]);

  if (failed) return (
    <div className="map placeholder" role="img" aria-label="Map placeholder">
      <img src="./map-placeholder.jpg" alt="" />
      <span className="maptag">{MAPTILER_KEY ? 'Map couldn’t load here — it shows on your published site' : 'Placeholder map — add your MapTiler key to show the live map'}</span>
    </div>
  );
  return <div className="map" ref={box} />;
}
