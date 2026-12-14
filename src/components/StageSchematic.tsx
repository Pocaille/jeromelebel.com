import type { Lang } from '../data/content';
import type { SchematicType } from '../data/projects';

interface StageSchematicProps {
  type: SchematicType;
  lang?: Lang;
  className?: string;
}

/**
 * Clean temporary stage/projection/print schematics until approved project visuals are added.
 */
export function StageSchematic({
  type,
  lang = 'fr',
  className = '',
}: StageSchematicProps) {
  const isFr = lang === 'fr';

  switch (type) {
    case 'concert-live':
      return (
        <svg
          className={`stage-schematic ${className}`}
          viewBox="0 0 480 220"
          aria-hidden="true"
        >
          <rect
            x="44"
            y="42"
            width="392"
            height="112"
            fill="var(--accent)"
            fillOpacity="0.1"
            stroke="var(--accent)"
            strokeWidth="1.3"
          />
          <line
            x1="74"
            y1="126"
            x2="406"
            y2="126"
            stroke="currentColor"
            strokeOpacity="0.32"
          />
          {[0, 1, 2, 3, 4, 5, 6].map((idx) => {
            const x = 92 + idx * 48;
            const h = idx % 2 === 0 ? 22 : 14;
            return (
              <rect
                key={idx}
                x={x}
                y={126 - h}
                width="26"
                height={h}
                fill="var(--accent)"
                fillOpacity={idx === 2 || idx === 4 ? 0.34 : 0.16}
                stroke="var(--accent)"
                strokeOpacity="0.65"
                strokeWidth="1"
              />
            );
          })}
          <text x="240" y="74" textAnchor="middle" className="schem-txt-acc">
            {isFr ? 'OPJV - Concert multimédia' : 'OPJV - Multimedia Concert'}
          </text>
          <text x="240" y="92" textAnchor="middle" className="schem-txt">
            {isFr
              ? 'Régie vidéo en direct · Resolume Arena'
              : 'Live video playback · Resolume Arena'}
          </text>
          <text x="240" y="182" textAnchor="middle" className="schem-txt">
            {isFr
              ? 'Théâtre Plaza, Montréal · 14 novembre 2026'
              : 'Théâtre Plaza, Montréal · November 14, 2026'}
          </text>
        </svg>
      );

    case 'panoramic-blend':
      return (
        <svg
          className={`stage-schematic ${className}`}
          viewBox="0 0 480 220"
          aria-hidden="true"
        >
          <rect
            x="40"
            y="46"
            width="400"
            height="108"
            fill="var(--accent)"
            fillOpacity="0.1"
            stroke="var(--accent)"
            strokeWidth="1.3"
          />
          <line
            x1="40"
            y1="100"
            x2="440"
            y2="100"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeDasharray="4 4"
          />
          <text x="240" y="96" textAnchor="middle" className="schem-txt-acc">
            {isFr ? 'Production audiovisuelle' : 'Audiovisual Production'}
          </text>
          <text x="240" y="118" textAnchor="middle" className="schem-txt">
            {isFr
              ? 'Habillage animé & postproduction'
              : 'Motion graphics & post-production'}
          </text>
        </svg>
      );

    case 'satosphere-dome':
      return (
        <svg
          className={`stage-schematic ${className}`}
          viewBox="0 0 480 220"
          aria-hidden="true"
        >
          {[82, 62, 42, 20].map((r) => (
            <circle
              key={r}
              cx="240"
              cy="110"
              r={r}
              fill={r === 82 ? 'var(--accent)' : 'none'}
              fillOpacity={r === 82 ? '0.1' : undefined}
              stroke={r === 82 ? 'var(--accent)' : 'currentColor'}
              strokeOpacity={r === 82 ? '0.85' : '0.32'}
              strokeDasharray={r === 42 ? '3 3' : undefined}
            />
          ))}
          <line
            x1="148"
            y1="110"
            x2="332"
            y2="110"
            stroke="currentColor"
            strokeOpacity="0.3"
          />
          <line
            x1="240"
            y1="20"
            x2="240"
            y2="200"
            stroke="currentColor"
            strokeOpacity="0.3"
          />
          <text x="36" y="36" className="schem-txt-acc">
            Domemaster 360°
          </text>
          <text x="36" y="52" className="schem-txt">
            Satosphère (18 m)
          </text>
        </svg>
      );

    case 'facade-cutouts':
      return (
        <svg
          className={`stage-schematic ${className}`}
          viewBox="0 0 480 220"
          aria-hidden="true"
        >
          <rect
            x="28"
            y="66"
            width="424"
            height="92"
            fill="var(--accent)"
            fillOpacity="0.12"
            stroke="var(--accent)"
            strokeWidth="1.4"
          />
          {[56, 116, 176, 236, 296, 356, 404].map((x, idx) => (
            <rect
              key={x}
              x={x}
              y={idx % 2 === 0 ? 82 : 88}
              width="28"
              height={idx % 2 === 0 ? 54 : 44}
              fill="rgba(0,0,0,0.45)"
              stroke="currentColor"
              strokeOpacity="0.55"
            />
          ))}
          <text x="28" y="52" className="schem-txt-acc">
            {isFr ? 'Façade 3136 × 672 px' : 'Facade 3136 × 672 px'}
          </text>
          <text x="240" y="184" textAnchor="middle" className="schem-txt">
            {isFr ? 'MAPP_MTL · 10e édition' : 'MAPP_MTL · 10th Edition'}
          </text>
        </svg>
      );

    case 'led-totems-8': {
      const heights = [108, 134, 152, 124, 146, 118, 150, 104];
      return (
        <svg
          className={`stage-schematic ${className}`}
          viewBox="0 0 480 220"
          aria-hidden="true"
        >
          <line
            x1="36"
            y1="184"
            x2="444"
            y2="184"
            stroke="currentColor"
            strokeOpacity="0.45"
          />
          {heights.map((h, i) => {
            const x = 58 + i * 48;
            const y = 184 - h;
            return (
              <rect
                key={i}
                x={x}
                y={y}
                width="26"
                height={h}
                fill="var(--accent)"
                fillOpacity={i % 2 === 0 ? 0.22 : 0.12}
                stroke="var(--accent)"
                strokeWidth="1.3"
              />
            );
          })}
          <text x="36" y="28" className="schem-txt-acc">
            {isFr ? '8 totems LED verticaux' : '8 Vertical LED Totems'}
          </text>
        </svg>
      );
    }

    case 'rebel-multiscreen':
      return (
        <svg
          className={`stage-schematic ${className}`}
          viewBox="0 0 480 220"
          aria-hidden="true"
        >
          <rect
            x="135"
            y="44"
            width="210"
            height="112"
            fill="var(--accent)"
            fillOpacity="0.18"
            stroke="var(--accent)"
            strokeWidth="1.5"
          />
          <polygon
            points="42,58 125,48 125,152 42,142"
            fill="var(--accent)"
            fillOpacity="0.1"
            stroke="currentColor"
            strokeOpacity="0.65"
          />
          <polygon
            points="438,58 355,48 355,152 438,142"
            fill="var(--accent)"
            fillOpacity="0.1"
            stroke="currentColor"
            strokeOpacity="0.65"
          />
          <rect
            x="96"
            y="24"
            width="288"
            height="12"
            fill="var(--accent)"
            fillOpacity="0.28"
            stroke="var(--accent)"
          />
          <text x="240" y="104" textAnchor="middle" className="schem-txt-acc">
            REBEL Toronto
          </text>
          <text x="240" y="122" textAnchor="middle" className="schem-txt">
            {isFr ? 'Système multi-écrans LED' : 'Multi-screen LED setup'}
          </text>
        </svg>
      );

    case 'heritage-lighting':
      return (
        <svg
          className={`stage-schematic ${className}`}
          viewBox="0 0 480 220"
          aria-hidden="true"
        >
          <polygon
            points="56,138 98,98 140,138 140,164 56,164"
            fill="var(--accent)"
            fillOpacity="0.16"
            stroke="var(--accent)"
            strokeWidth="1.3"
          />
          <polygon
            points="172,130 230,82 288,130 288,164 172,164"
            fill="var(--accent)"
            fillOpacity="0.22"
            stroke="var(--accent)"
            strokeWidth="1.3"
          />
          <polygon
            points="318,140 366,102 414,140 414,164 318,164"
            fill="var(--accent)"
            fillOpacity="0.14"
            stroke="var(--accent)"
            strokeWidth="1.3"
          />
          <line
            x1="40"
            y1="184"
            x2="440"
            y2="184"
            stroke="currentColor"
            strokeOpacity="0.35"
          />
          {Array.from({ length: 34 }).map((_, idx) => {
            const x = 48 + idx * 11.5;
            const amp = 4 + ((idx * 7) % 13);
            return (
              <line
                key={idx}
                x1={x}
                y1={184 - amp}
                x2={x}
                y2={184 + amp}
                stroke={idx % 3 === 0 ? 'var(--accent)' : 'currentColor'}
                strokeOpacity={idx % 3 === 0 ? 0.9 : 0.45}
                strokeWidth="2"
              />
            );
          })}
          <text x="36" y="34" className="schem-txt-acc">
            Les Galets - Natashquan
          </text>
          <text x="36" y="50" className="schem-txt">
            {isFr
              ? 'Animation lumière & trame sonore'
              : 'Lighting animation & soundtrack sync'}
          </text>
        </svg>
      );

    case 'fulldome-pack':
      return (
        <svg
          className={`stage-schematic ${className}`}
          viewBox="0 0 480 220"
          aria-hidden="true"
        >
          <circle
            cx="136"
            cy="112"
            r="68"
            fill="var(--accent)"
            fillOpacity="0.14"
            stroke="var(--accent)"
            strokeWidth="1.4"
          />
          <circle
            cx="136"
            cy="112"
            r="44"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.4"
            strokeDasharray="4 3"
          />
          <circle
            cx="136"
            cy="112"
            r="18"
            fill="none"
            stroke="var(--accent)"
            strokeOpacity="0.8"
          />
          <rect
            x="236"
            y="50"
            width="206"
            height="54"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.45"
          />
          <text x="250" y="74" className="schem-txt-acc">
            Horizon Ludique (360°)
          </text>
          <text x="250" y="92" className="schem-txt">
            {isFr ? 'Sélection officielle · 4 pays' : 'Official selection · 4 countries'}
          </text>
          <rect
            x="236"
            y="116"
            width="206"
            height="54"
            fill="var(--accent)"
            fillOpacity="0.1"
            stroke="var(--accent)"
          />
          <text x="250" y="140" className="schem-txt-acc">
            {isFr ? 'Pack Melesul3 I' : 'Melesul3 I Pack'}
          </text>
          <text x="250" y="158" className="schem-txt">
            2K HAP &amp; 2K DXV
          </text>
        </svg>
      );

    case 'stage-festival':
      return (
        <svg
          className={`stage-schematic ${className}`}
          viewBox="0 0 480 220"
          aria-hidden="true"
        >
          <rect
            x="52"
            y="42"
            width="376"
            height="122"
            fill="var(--accent)"
            fillOpacity="0.12"
            stroke="var(--accent)"
            strokeWidth="1.4"
          />
          <rect
            x="92"
            y="62"
            width="136"
            height="82"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.4"
          />
          <rect
            x="252"
            y="62"
            width="136"
            height="82"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.4"
          />
          <line
            x1="36"
            y1="184"
            x2="444"
            y2="184"
            stroke="currentColor"
            strokeOpacity="0.4"
          />
          <text x="240" y="108" textAnchor="middle" className="schem-txt-acc">
            {isFr
              ? 'Diffusion scénique & régie live'
              : 'Live stage playback & VJing'}
          </text>
        </svg>
      );

    case 'northsec-pcb':
      return (
        <svg
          className={`stage-schematic ${className}`}
          viewBox="0 0 480 220"
          aria-hidden="true"
        >
          <rect
            x="74"
            y="34"
            width="144"
            height="152"
            rx="6"
            fill="var(--accent)"
            fillOpacity="0.12"
            stroke="var(--accent)"
            strokeWidth="1.5"
          />
          <rect
            x="128"
            y="44"
            width="36"
            height="8"
            rx="4"
            fill="rgba(0,0,0,0.5)"
            stroke="currentColor"
            strokeOpacity="0.55"
          />
          <polyline
            points="94,80 122,80 134,94 176,94"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="1.4"
          />
          <polyline
            points="94,116 140,116 156,132 198,132"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.5"
            strokeWidth="1.2"
          />
          <circle cx="176" cy="94" r="3.5" fill="var(--accent)" />
          <circle cx="198" cy="132" r="3.5" fill="currentColor" fillOpacity="0.7" />
          <rect
            x="104"
            y="146"
            width="84"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.45"
          />
          <text x="146" y="161" textAnchor="middle" className="schem-txt-acc">
            PCB 2026
          </text>
          <rect
            x="252"
            y="44"
            width="166"
            height="58"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.45"
          />
          <text x="266" y="68" className="schem-txt-acc">
            NorthSec 2026
          </text>
          <text x="266" y="86" className="schem-txt">
            {isFr ? 'Badge PCB, cordons & jetons' : 'PCB badge, lanyards & tokens'}
          </text>
          <rect
            x="252"
            y="116"
            width="166"
            height="58"
            fill="var(--accent)"
            fillOpacity="0.1"
            stroke="var(--accent)"
          />
          <text x="266" y="140" className="schem-txt-acc">
            {isFr ? 'Imprimé & site' : 'Print & signage'}
          </text>
          <text x="266" y="158" className="schem-txt">
            {isFr
              ? 'T-shirt, stickers & signalétique'
              : 'T-shirt, stickers & site panels'}
          </text>
        </svg>
      );

    case 'album-sleeve':
      return (
        <svg
          className={`stage-schematic ${className}`}
          viewBox="0 0 240 240"
          aria-hidden="true"
        >
          <circle
            cx="144"
            cy="120"
            r="64"
            fill="var(--accent)"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeOpacity="0.5"
            strokeWidth="1.3"
          />
          <circle
            cx="144"
            cy="120"
            r="17"
            fill="rgba(0,0,0,0.45)"
            stroke="var(--accent)"
            strokeWidth="1.3"
          />
          <rect
            x="28"
            y="48"
            width="136"
            height="144"
            fill="rgba(6, 14, 14, 0.88)"
            stroke="var(--accent)"
            strokeWidth="1.5"
          />
          <line
            x1="44"
            y1="82"
            x2="148"
            y2="82"
            stroke="var(--accent)"
            strokeOpacity="0.7"
          />
          <line
            x1="44"
            y1="98"
            x2="126"
            y2="98"
            stroke="currentColor"
            strokeOpacity="0.4"
          />
          <rect
            x="44"
            y="116"
            width="104"
            height="56"
            fill="var(--accent)"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeOpacity="0.35"
          />
        </svg>
      );

    case 'music-wave':
      return (
        <svg
          className={`stage-schematic ${className}`}
          viewBox="0 0 480 220"
          aria-hidden="true"
        >
          <circle
            cx="132"
            cy="110"
            r="64"
            fill="var(--accent)"
            fillOpacity="0.12"
            stroke="var(--accent)"
            strokeWidth="1.4"
          />
          <circle
            cx="132"
            cy="110"
            r="42"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.35"
            strokeDasharray="4 3"
          />
          <circle
            cx="132"
            cy="110"
            r="12"
            fill="rgba(0,0,0,0.5)"
            stroke="var(--accent)"
            strokeWidth="1.4"
          />
          <line
            x1="226"
            y1="110"
            x2="444"
            y2="110"
            stroke="currentColor"
            strokeOpacity="0.3"
          />
          {Array.from({ length: 19 }).map((_, idx) => {
            const x = 232 + idx * 11.4;
            const amp = 10 + ((idx * 17 + 7) % 44);
            return (
              <line
                key={idx}
                x1={x}
                y1={110 - amp}
                x2={x}
                y2={110 + amp}
                stroke={idx % 3 === 0 ? 'var(--accent)' : 'currentColor'}
                strokeOpacity={idx % 3 === 0 ? 0.92 : 0.48}
                strokeWidth="3"
              />
            );
          })}
          <text x="232" y="42" className="schem-txt-acc">
            Audio · Radio · Live
          </text>
          <text x="232" y="186" className="schem-txt">
            Pocaille / Rave de Nuit
          </text>
        </svg>
      );
  }
}
