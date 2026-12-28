'use client';

export default function PlaygroundBackdrop({ windMode = 'calm' }) {
  const swingClass =
    windMode === 'gusty'
      ? 'swing-seat-group is-gusty'
      : windMode === 'breeze'
        ? 'swing-seat-group is-breeze'
        : 'swing-seat-group is-calm';

  return (
    <div className="playground-backdrop" aria-hidden="true">
      <svg
        className="playground-svg"
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMax meet"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="pg-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#66ACDC" />
            <stop offset="52%" stopColor="#AED7F2" />
            <stop offset="86%" stopColor="#E1F1FA" />
            <stop offset="100%" stopColor="#F0F8FC" />
          </linearGradient>
          <radialGradient id="pg-sun" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="#FFF7D6" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#FFF3C4" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#FFF3C4" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="pg-hill-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D7EAF5" />
            <stop offset="100%" stopColor="#C1DCEB" />
          </linearGradient>
          <linearGradient id="pg-hill-mid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EBF5FB" />
            <stop offset="100%" stopColor="#CEE3F0" />
          </linearGradient>
          <linearGradient id="pg-ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D4E6F2" />
            <stop offset="30%" stopColor="#C1D8E8" />
            <stop offset="100%" stopColor="#A9C6DC" />
          </linearGradient>
        </defs>

        {/* Winter sky */}
        

        {/* Soft winter sun */}
        <circle cx="235" cy="145" r="115" fill="url(#pg-sun)" />
        <circle cx="235" cy="145" r="38" fill="#FFF7D4" opacity="0.88" />

        {/* Fluffy gentle drifting clouds */}
        <g className="pg-cloud pg-cloud-1" fill="#FFFFFF" opacity="0.72">
          <ellipse cx="480" cy="150" rx="58" ry="20" />
          <ellipse cx="522" cy="140" rx="40" ry="22" />
          <ellipse cx="445" cy="148" rx="34" ry="16" />
        </g>
        <g className="pg-cloud pg-cloud-2" fill="#FFFFFF" opacity="0.62">
          <ellipse cx="1180" cy="130" rx="68" ry="22" />
          <ellipse cx="1225" cy="120" rx="42" ry="22" />
          <ellipse cx="1138" cy="132" rx="38" ry="15" />
        </g>

        {/* Distant snow hills */}
        <path
          d="M0 650 Q260 540 560 620 T1160 605 T1600 585 L1600 900 L0 900 Z"
          fill="url(#pg-hill-far)"
        />
        <path
          d="M0 700 Q340 625 680 680 T1320 660 T1600 685 L1600 900 L0 900 Z"
          fill="url(#pg-hill-mid)"
        />

        {/* Wooden picket fence across the back edge of the playground */}
        <g id="pg-fence" opacity="0.96">
          <rect x="0" y="728" width="1600" height="10" fill="#B88B5D" />
          <rect x="0" y="762" width="1600" height="10" fill="#A97B4D" />
          {Array.from({ length: 34 }).map((_, i) => {
            const x = i * 48 + 8;
            return (
              <g key={i}>
                <path
                  d={`M${x} 788 L${x} 714 L${x + 11} 701 L${x + 22} 714 L${x + 22} 788 Z`}
                  fill={i % 2 === 0 ? '#D2A779' : '#C89B6C'}
                  stroke="#9C7145"
                  strokeWidth="1.5"
                />
                {/* Little snow cap on each fence picket */}
                <path
                  d={`M${x - 1} 715 Q${x + 11} 696 ${x + 23} 715 Q${x + 11} 710 ${x - 1} 715 Z`}
                  fill="#F8FCFF"
                />
              </g>
            );
          })}
        </g>

        {/* Playground base snowy yard boundary */}
        <rect x="0" y="782" width="1600" height="118" fill="url(#pg-ground)" />
        <line x1="0" y1="782" x2="1600" y2="782" stroke="#8FB2CC" strokeWidth="3" opacity="0.55" />

        <g className="lake">
          <ellipse cx="800" cy="812" rx="660" ry="84" fill="#82c4df" stroke="white" strokeWidth="8"/>
          {[490,680,940].map(x=><path key={x} d={`M${x} 834 l140 -46 m-55 33 l64 -21`} stroke="#ddf7ff" strokeWidth="6"/>)}
        </g>
        <g className="village">
          {[450,720,980].map((x,i)=><g key={x} transform={`translate(${x} 655)`}>
            <rect width="170" height="130" fill={['#ba5940','#417583','#ba8040'][i]}/>
            <path d="M-20 0 L85 -80 L190 0Z" fill="#73463c" stroke="white" strokeWidth="14"/>
            <rect x="65" y="54" width="40" height="76" fill="#523b31"/>
            <path d="M20 40h30v42H20z M120 40h30v42h-30z" fill="#ffdf84" stroke="white" strokeWidth="5"/>
          </g>)}
        </g>
        {/* Left snowy pine trees */}
        <g id="pg-trees-left">
          <g transform="translate(88, 782)">
            <rect x="-12" y="-58" width="24" height="58" rx="4" fill="#6F4C34" />
            <path d="M-86 -48 L0 -185 L86 -48 Z" fill="#2F725B" />
            <path d="M-70 -116 L0 -238 L70 -116 Z" fill="#3B876C" />
            <path d="M-50 -178 L0 -276 L50 -178 Z" fill="#499D7D" />
            {/* Snow branch caps */}
            <path d="M-52 -176 Q0 -278 52 -176 Q25 -192 0 -178 Q-25 -192 -52 -176 Z" fill="#F8FCFF" />
            <path d="M-64 -116 Q-32 -136 0 -120 Q32 -136 64 -116 Q32 -102 0 -110 Q-32 -102 -64 -116 Z" fill="#F2F9FD" />
            <path d="M-76 -48 Q-38 -70 0 -52 Q38 -70 76 -48 Q38 -36 0 -44 Q-38 -36 -76 -48 Z" fill="#EBF5FB" />
          </g>
          <g transform="translate(20, 786) scale(0.76)">
            <rect x="-11" y="-52" width="22" height="52" rx="4" fill="#65452F" />
            <path d="M-78 -44 L0 -170 L78 -44 Z" fill="#2A6551" />
            <path d="M-60 -108 L0 -220 L60 -108 Z" fill="#357960" />
            <path d="M-46 -156 Q0 -224 46 -156 Q0 -142 -46 -156 Z" fill="#F4FAFE" />
          </g>
        </g>

        {/* Right snowy pine trees */}
        <g id="pg-trees-right">
          <g transform="translate(1515, 782)">
            <rect x="-12" y="-58" width="24" height="58" rx="4" fill="#6F4C34" />
            <path d="M-86 -48 L0 -185 L86 -48 Z" fill="#2F725B" />
            <path d="M-70 -116 L0 -238 L70 -116 Z" fill="#3B876C" />
            <path d="M-50 -178 L0 -276 L50 -178 Z" fill="#499D7D" />
            <path d="M-52 -176 Q0 -278 52 -176 Q25 -192 0 -178 Q-25 -192 -52 -176 Z" fill="#F8FCFF" />
            <path d="M-64 -116 Q-32 -136 0 -120 Q32 -136 64 -116 Q32 -102 0 -110 Q-32 -102 -64 -116 Z" fill="#F2F9FD" />
            <path d="M-76 -48 Q-38 -70 0 -52 Q38 -70 76 -48 Q38 -36 0 -44 Q-38 -36 -76 -48 Z" fill="#EBF5FB" />
          </g>
          <g transform="translate(1582, 786) scale(0.72)">
            <rect x="-11" y="-52" width="22" height="52" rx="4" fill="#65452F" />
            <path d="M-78 -44 L0 -170 L78 -44 Z" fill="#2A6551" />
            <path d="M-60 -108 L0 -220 L60 -108 Z" fill="#357960" />
            <path d="M-46 -156 Q0 -224 46 -156 Q0 -142 -46 -156 Z" fill="#F4FAFE" />
          </g>
        </g>

        {/* Left edge: playful red & yellow A-frame Swing Set with wind-swaying seats */}
        <g id="pg-swings" transform="translate(175, 588)">
          {/* Back legs */}
          <line x1="28" y1="12" x2="-4" y2="200" stroke="#B63C3C" strokeWidth="10" strokeLinecap="round" />
          <line x1="212" y1="12" x2="244" y2="200" stroke="#B63C3C" strokeWidth="10" strokeLinecap="round" />
          {/* Front legs */}
          <line x1="28" y1="12" x2="62" y2="200" stroke="#DF5353" strokeWidth="11" strokeLinecap="round" />
          <line x1="212" y1="12" x2="178" y2="200" stroke="#DF5353" strokeWidth="11" strokeLinecap="round" />
          {/* Side A-frame crossbars */}
          <line x1="12" y1="108" x2="45" y2="108" stroke="#F0BD47" strokeWidth="6" strokeLinecap="round" />
          <line x1="195" y1="108" x2="228" y2="108" stroke="#F0BD47" strokeWidth="6" strokeLinecap="round" />
          {/* Top beam */}
          <line x1="20" y1="12" x2="220" y2="12" stroke="#F2C14E" strokeWidth="13" strokeLinecap="round" />
          {/* Snow dusting on top beam */}
          <path d="M22 6 Q70 -2 120 5 Q170 -3 218 6 Q170 11 120 9 Q70 12 22 6 Z" fill="#F9FDFF" />
          {/* Swing 1 */}
          <g className={swingClass} style={{ transformOrigin: '88px 14px' }}>
            <line x1="74" y1="14" x2="74" y2="136" stroke="#53687A" strokeWidth="3" />
            <line x1="102" y1="14" x2="102" y2="136" stroke="#53687A" strokeWidth="3" />
            <rect x="66" y="132" width="44" height="10" rx="4" fill="#3B82B8" />
          </g>
          {/* Swing 2 */}
          <g className={swingClass} style={{ transformOrigin: '152px 14px', animationDelay: '-0.9s' }}>
            <line x1="138" y1="14" x2="138" y2="136" stroke="#53687A" strokeWidth="3" />
            <line x1="166" y1="14" x2="166" y2="136" stroke="#53687A" strokeWidth="3" />
            <rect x="130" y="132" width="44" height="10" rx="4" fill="#EE7651" />
          </g>
        </g>

        {/* Right edge: cheerful blue & coral Playground Slide */}
        <g id="pg-slide" transform="translate(1195, 578)">
          {/* Ladder & support frame */}
          <line x1="168" y1="18" x2="218" y2="210" stroke="#2F6E9E" strokeWidth="10" strokeLinecap="round" />
          <line x1="126" y1="18" x2="126" y2="210" stroke="#3B82B8" strokeWidth="10" strokeLinecap="round" />
          {/* Rungs */}
          <line x1="176" y1="54" x2="132" y2="54" stroke="#F2C14E" strokeWidth="7" strokeLinecap="round" />
          <line x1="186" y1="92" x2="132" y2="92" stroke="#F2C14E" strokeWidth="7" strokeLinecap="round" />
          <line x1="196" y1="130" x2="132" y2="130" stroke="#F2C14E" strokeWidth="7" strokeLinecap="round" />
          <line x1="206" y1="168" x2="132" y2="168" stroke="#F2C14E" strokeWidth="7" strokeLinecap="round" />
          {/* Top platform & railing */}
          <rect x="108" y="12" width="66" height="14" rx="5" fill="#F2C14E" />
          <path d="M118 12 L118 -20 Q140 -34 166 -20 L166 12" fill="none" stroke="#3B82B8" strokeWidth="8" strokeLinecap="round" />
          {/* Little snow tuft on slide top */}
          <path d="M114 -19 Q141 -37 168 -19 Q141 -22 114 -19 Z" fill="#F9FDFF" />
          {/* Curved coral slide chute */}
          <path
            d="M114 22 C88 26 70 112 28 168 L-8 190 Q-16 196 -8 206 L10 208 C64 176 96 108 126 42 Z"
            fill="#EE7651"
            stroke="#C95634"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Inner glossy slide channel highlight */}
          <path
            d="M110 34 C88 42 68 118 28 176"
            fill="none"
            stroke="#F9AE8F"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.7"
          />
          {/* Snow dusting perched at the base of the chute */}
          <ellipse cx="4" cy="206" rx="34" ry="8" fill="#F6FBFF" opacity="0.92" />
        </g>

        {/* Subtle cozy painted park sign post tucked on far back-left */}
        <g transform="translate(465, 718)" opacity="0.92">
          <rect x="-4" y="0" width="8" height="72" rx="3" fill="#8C623E" />
          <rect x="-36" y="-8" width="72" height="24" rx="6" fill="#3B82B8" stroke="#FFFFFF" strokeWidth="2.5" />
          <text x="0" y="9" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="700" fontFamily="Segoe UI, sans-serif">
            SNOW PARK
          </text>
          <path d="M-34 -8 Q0 -16 34 -8 Q0 -5 -34 -8 Z" fill="#F9FDFF" />
        </g>
      </svg>
    </div>
  );
}

