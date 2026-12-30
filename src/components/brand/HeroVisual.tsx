import { cn } from "../../lib/utils";

/**
 * Visuel 3D dessiné à la main en SVG : livre ouvert, remise de diplôme, cartes flottantes.
 * Aucune image externe : le rendu reste net sur tous les écrans et se charge instantanément.
 */
export function HeroVisual({ className }: { className?: string }) {
  const displayFont = '"Bricolage Grotesque Variable", "Bricolage Grotesque", sans-serif';
  const bodyFont = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", sans-serif';

  return (
    <svg
      viewBox="0 0 600 560"
      className={cn("h-auto w-full select-none", className)}
      role="img"
      aria-label="Illustration en volume : un livre ouvert, une toque de diplômé et des cartes de résultats."
    >
      <defs>
        <linearGradient id="hero-blob" x1="120" y1="70" x2="500" y2="520" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F0F6FF" />
          <stop offset="0.55" stopColor="#E2EEFF" />
          <stop offset="1" stopColor="#D3E4FF" />
        </linearGradient>
        <linearGradient id="hero-cover" x1="140" y1="330" x2="460" y2="470" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3B82F6" />
          <stop offset="1" stopColor="#1552D6" />
        </linearGradient>
        <linearGradient id="hero-cover-edge" x1="150" y1="340" x2="450" y2="490" gradientUnits="userSpaceOnUse">
          <stop stopColor="#164ED0" />
          <stop offset="1" stopColor="#0B2F8F" />
        </linearGradient>
        <linearGradient id="hero-page-left" x1="150" y1="320" x2="292" y2="450" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E9F2FF" />
        </linearGradient>
        <linearGradient id="hero-page-right" x1="450" y1="320" x2="308" y2="450" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#D7E6FF" />
        </linearGradient>
        <linearGradient id="hero-layer" x1="150" y1="330" x2="450" y2="460" gradientUnits="userSpaceOnUse">
          <stop stopColor="#D4E3FF" />
          <stop offset="1" stopColor="#BFD4FB" />
        </linearGradient>
        <linearGradient id="hero-cap-top" x1="112" y1="122" x2="244" y2="188" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F93FF" />
          <stop offset="1" stopColor="#1B5CE8" />
        </linearGradient>
        <linearGradient id="hero-cap-base" x1="150" y1="170" x2="216" y2="208" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1D4ED8" />
          <stop offset="1" stopColor="#0E359F" />
        </linearGradient>
        <radialGradient id="hero-sphere" cx="0.34" cy="0.28" r="0.82">
          <stop stopColor="#A8C8FF" />
          <stop offset="0.45" stopColor="#3B7BFF" />
          <stop offset="1" stopColor="#123FA8" />
        </radialGradient>
        <radialGradient id="hero-sphere-violet" cx="0.34" cy="0.28" r="0.85">
          <stop stopColor="#D7C7FF" />
          <stop offset="0.5" stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#4C1D95" />
        </radialGradient>
        <radialGradient id="hero-sphere-small" cx="0.34" cy="0.28" r="0.85">
          <stop stopColor="#D6ECFF" />
          <stop offset="0.55" stopColor="#60A5FA" />
          <stop offset="1" stopColor="#1D4ED8" />
        </radialGradient>
        <linearGradient id="hero-tile" x1="470" y1="360" x2="530" y2="430" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F8CFF" />
          <stop offset="1" stopColor="#1B5CE8" />
        </linearGradient>
        <filter id="hero-card-shadow" x="-40%" y="-40%" width="180%" height="200%">
          <feDropShadow dx="0" dy="16" stdDeviation="15" floodColor="#173B8F" floodOpacity="0.18" />
        </filter>
        <filter id="hero-soft-shadow" x="-40%" y="-40%" width="180%" height="200%">
          <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#173B8F" floodOpacity="0.16" />
        </filter>
        <filter id="hero-blur" x="-50%" y="-200%" width="200%" height="500%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
        <clipPath id="hero-left-page">
          <path d="M 142 322 C 186 310, 248 326, 292 348 L 292 452 C 248 431, 186 416, 138 426 Z" />
        </clipPath>
        <clipPath id="hero-right-page">
          <path d="M 458 322 C 414 310, 352 326, 308 348 L 308 452 C 352 431, 414 416, 462 426 Z" />
        </clipPath>
      </defs>

      {/* Halo et décor */}
      <path
        d="M 92 294 C 72 152, 214 46, 374 72 C 512 94, 578 214, 544 348 C 512 474, 388 532, 250 524 C 138 517, 108 430, 92 294 Z"
        fill="url(#hero-blob)"
      />
      <path
        d="M 116 294 C 98 164, 228 70, 372 92 C 498 112, 552 220, 522 342 C 494 456, 382 506, 256 500 C 156 494, 130 418, 116 294 Z"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.7"
        strokeWidth="2"
      />
      <circle cx="510" cy="96" r="46" fill="none" stroke="#B9D4FF" strokeWidth="2" strokeDasharray="3 9" strokeLinecap="round" />
      <circle cx="88" cy="122" r="7" fill="#BFDBFE" />
      <circle cx="528" cy="470" r="9" fill="#BFDBFE" />

      {/* Étoile scintillante */}
      <path
        className="svg-float"
        d="M 548 286 C 550 296 552 299 562 302 C 552 304 550 307 548 318 C 546 307 544 304 534 302 C 544 299 546 296 548 286 Z"
        fill="#60A5FA"
      />
      <path
        className="svg-float-reverse"
        d="M 74 246 C 75.5 252 77 254 83 256 C 77 257.5 75.5 259.5 74 266 C 72.5 259.5 71 257.5 65 256 C 71 254 72.5 252 74 246 Z"
        fill="#93C5FD"
      />

      {/* Ombre du livre */}
      <ellipse cx="300" cy="503" rx="178" ry="19" fill="#1B64F2" opacity="0.16" filter="url(#hero-blur)" />

      {/* Livre ouvert */}
      <g className="svg-float-slow">
        {/* Couverture rigide */}
        <path
          d="M 116 342 C 176 326, 246 340, 300 368 L 300 478 C 246 450, 176 438, 116 450 Z"
          fill="url(#hero-cover-edge)"
        />
        <path
          d="M 484 342 C 424 326, 354 340, 300 368 L 300 478 C 354 450, 424 438, 484 450 Z"
          fill="url(#hero-cover-edge)"
        />
        <path
          d="M 122 338 C 180 322, 248 336, 300 364 L 300 470 C 248 444, 180 432, 122 442 Z"
          fill="url(#hero-cover)"
        />
        <path
          d="M 478 338 C 420 322, 352 336, 300 364 L 300 470 C 352 444, 420 432, 478 442 Z"
          fill="url(#hero-cover)"
        />

        {/* Épaisseur des pages */}
        <path
          d="M 138 329 C 184 317, 246 332, 293 355 L 293 459 C 246 438, 184 423, 134 433 Z"
          fill="url(#hero-layer)"
        />
        <path
          d="M 462 329 C 416 317, 354 332, 307 355 L 307 459 C 354 438, 416 423, 466 433 Z"
          fill="url(#hero-layer)"
        />

        {/* Pages supérieures */}
        <path
          d="M 142 322 C 186 310, 248 326, 292 348 L 292 452 C 248 431, 186 416, 138 426 Z"
          fill="url(#hero-page-left)"
        />
        <path
          d="M 458 322 C 414 310, 352 326, 308 348 L 308 452 C 352 431, 414 416, 462 426 Z"
          fill="url(#hero-page-right)"
        />

        {/* Lignes de texte sur la page de gauche */}
        <g clipPath="url(#hero-left-page)" fill="none" strokeLinecap="round">
          <path d="M 162 344 C 190 339, 224 346, 254 360" stroke="#1B64F2" strokeWidth="6" opacity="0.85" />
          <path d="M 156 361 C 190 355, 228 364, 266 382" stroke="#BFD4F8" strokeWidth="5" />
          <path d="M 152 376 C 186 370, 222 379, 256 395" stroke="#CADCFA" strokeWidth="5" />
          <path d="M 150 391 C 174 386, 198 391, 220 401" stroke="#D7E5FC" strokeWidth="5" />
          <path d="M 150 406 C 176 401, 202 406, 232 418" stroke="#D7E5FC" strokeWidth="5" />
        </g>

        {/* Lignes de texte sur la page de droite */}
        <g clipPath="url(#hero-right-page)" fill="none" strokeLinecap="round">
          <path d="M 438 344 C 410 339, 376 346, 346 360" stroke="#1B64F2" strokeWidth="6" opacity="0.85" />
          <path d="M 444 361 C 410 355, 372 364, 334 382" stroke="#BFD4F8" strokeWidth="5" />
          <path d="M 448 376 C 414 370, 378 379, 344 395" stroke="#CADCFA" strokeWidth="5" />
          <path d="M 450 391 C 414 385, 384 391, 358 403" stroke="#D7E5FC" strokeWidth="5" />
          <path d="M 450 406 C 424 400, 396 406, 368 418" stroke="#D7E5FC" strokeWidth="5" />
        </g>

        {/* Signet */}
        <path d="M 295 360 L 312 363 L 310 442 L 303 433 L 295 440 Z" fill="#60A5FA" />
        <path d="M 295 360 L 312 363 L 311 390 L 296 387 Z" fill="#93C5FD" opacity="0.7" />

        {/* Pli central */}
        <path d="M 292 348 C 297 343, 303 343, 308 348 L 308 452 C 303 456, 297 456, 292 452 Z" fill="#C6DAFC" />
        <path d="M 300 347 L 300 454" stroke="#9DBEF5" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M 142 322 C 186 310, 248 326, 292 348" stroke="#FFFFFF" strokeWidth="2" fill="none" opacity="0.9" />
        <path d="M 458 322 C 414 310, 352 326, 308 348" stroke="#FFFFFF" strokeWidth="2" fill="none" opacity="0.9" />
      </g>

      {/* Toque de diplômé */}
      <g className="svg-float" filter="url(#hero-soft-shadow)" transform="translate(176 152) rotate(-8) translate(-176 -152)">
        <path d="M 150 172 L 150 194 C 152 208, 200 210, 204 194 L 204 172 Z" fill="url(#hero-cap-base)" />
        <path d="M 110 155 L 178 123 L 246 155 L 178 187 Z" fill="url(#hero-cap-top)" />
        <path d="M 122 155 L 178 131 L 234 155 L 178 179 Z" fill="#6BA1FF" opacity="0.38" />
        <path d="M 110 155 L 178 187 L 246 155" fill="none" stroke="#0F3AAE" strokeWidth="2.5" strokeLinejoin="round" opacity="0.35" />
        <path d="M 178 155 C 198 160, 222 164, 236 166 L 238 198" fill="none" stroke="#BAE6FD" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="238" cy="204" r="6.5" fill="#93C5FD" />
        <circle cx="236" cy="202" r="2.2" fill="#FFFFFF" opacity="0.7" />
        <circle cx="178" cy="155" r="4.5" fill="#0F3AAE" opacity="0.6" />
      </g>

      {/* Sphère principale */}
      <g className="svg-float-slow">
        <ellipse cx="462" cy="220" rx="34" ry="8" fill="#1B64F2" opacity="0.12" filter="url(#hero-blur)" />
        <circle cx="456" cy="168" r="36" fill="url(#hero-sphere)" />
        <ellipse cx="444" cy="154" rx="11" ry="6" fill="#FFFFFF" opacity="0.5" transform="rotate(-28 444 154)" />
      </g>

      {/* Petite sphère violette */}
      <circle cx="88" cy="398" r="18" fill="url(#hero-sphere-violet)" />
      <ellipse cx="82" cy="391" rx="5.5" ry="3" fill="#FFFFFF" opacity="0.5" transform="rotate(-28 82 391)" />

      {/* Petite sphère bleue */}
      <circle cx="520" cy="308" r="11" fill="url(#hero-sphere-small)" />

      {/* Pastille de message */}
      <g className="svg-float-reverse" filter="url(#hero-card-shadow)">
        <rect x="58" y="48" width="132" height="42" rx="21" fill="#FFFFFF" />
        <circle cx="82" cy="69" r="11" fill="#E0EBFF" />
        <circle cx="82" cy="66" r="2" fill="#1B64F2" />
        <circle cx="76.5" cy="72" r="2" fill="#1B64F2" />
        <circle cx="87.5" cy="72" r="2" fill="#1B64F2" />
        <rect x="101" y="61" width="66" height="7" rx="3.5" fill="#DCE7F8" />
        <rect x="101" y="72" width="42" height="6" rx="3" fill="#E8EFF9" />
      </g>

      {/* Carte moyenne */}
      <g className="svg-float" filter="url(#hero-card-shadow)">
        <g transform="rotate(3 447 119)">
          <rect x="338" y="58" width="218" height="122" rx="28" fill="#FFFFFF" />
          <rect x="358" y="78" width="42" height="42" rx="14" fill="#EEF4FF" />
          <path d="M 369 104 L 377 96 L 385 101 L 394 89" fill="none" stroke="#1B64F2" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="394" cy="89" r="3" fill="#1B64F2" />
          <text x="412" y="93" fontFamily={bodyFont} fontSize="11.5" fontWeight="600" fill="#64748B">
            Moyenne générale
          </text>
          <text x="412" y="109" fontFamily={bodyFont} fontSize="10.5" fontWeight="500" fill="#94A3B8">
            2e trimestre
          </text>
          <text x="358" y="154" fontFamily={displayFont} fontSize="31" fontWeight="700" fill="#0B1220">
            14,8
            <tspan fontFamily={bodyFont} fontSize="13" fontWeight="600" fill="#94A3B8">
              /20
            </tspan>
          </text>
          <rect x="478" y="132" width="60" height="25" rx="12.5" fill="#ECFDF5" />
          <path d="M 491 147 L 495 143 L 499 145 L 504 138" fill="none" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <text x="512" y="148.5" textAnchor="middle" fontFamily={bodyFont} fontSize="10.5" fontWeight="700" fill="#059669">
            +0,9
          </text>
        </g>
      </g>

      {/* Carte prochain cours */}
      <g className="svg-float-reverse" filter="url(#hero-card-shadow)">
        <g transform="rotate(-4 128 396)">
          <rect x="20" y="348" width="216" height="96" rx="26" fill="#FFFFFF" />
          <rect x="38" y="367" width="42" height="42" rx="14" fill="#E8FBF3" />
          <path d="M 50 389 C 52 381, 60 378, 67 380 C 63 382, 61 386, 60 393 C 57 391, 53 390, 50 389 Z" fill="#10B981" />
          <path d="M 58 394 C 59 390, 61 387, 64 385" fill="none" stroke="#10B981" strokeWidth="1.6" strokeLinecap="round" />
          <text x="92" y="381" fontFamily={bodyFont} fontSize="11" fontWeight="600" fill="#64748B">
            Prochain cours
          </text>
          <text x="92" y="400" fontFamily={displayFont} fontSize="16.5" fontWeight="700" fill="#0B1220">
            SVT · 10:15
          </text>
          <text x="92" y="417" fontFamily={bodyFont} fontSize="10.5" fontWeight="500" fill="#94A3B8">
            Salle 204 · Mme Dubois
          </text>
        </g>
      </g>

      {/* Pastille check en volume */}
      <g className="svg-float-slow" filter="url(#hero-soft-shadow)">
        <g transform="rotate(10 500 400)">
          <rect x="471" y="371" width="58" height="58" rx="20" fill="url(#hero-tile)" />
          <path d="M 486 400 L 496 410 L 515 389" fill="none" stroke="#FFFFFF" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    </svg>
  );
}
