// The mentor is drawn in local joint coordinates. Only the shoulder, elbow,
// knees, head and expression change pose, so the silhouette stays crisp at phone size.
function leg(side){
  return `<g class="maya-leg ${side}" transform-origin="0 0">
    <path d="M-10 -2 Q-7 -8 9 -3 L8 17 L6 36 Q-1 39 -7 35 L-10 13Z" fill="url(#ma-trousers)" stroke="#12172b" stroke-width="2"/>
    <path d="M-7 11 Q-2 17 6 14 M-6 28 L4 31" fill="none" stroke="#151a2e" stroke-width="2"/>
    <g class="maya-knee">
      <path d="M-7 31 L6 32 L5 59 L-6 61 Q-10 39 -7 31" fill="#243044" stroke="#12172b" stroke-width="1.8"/>
      <path d="M-9 49 H6 L7 61 Q19 64 16 70 H-10 L-9 60Z" fill="#141b2a" stroke="#0c1222" stroke-width="2"/>
      <path d="M-9 67 H16 M-7 51 H5" fill="none" stroke="#586779" stroke-width="2"/>
      <path d="M-7 54 H-3 V61 H-7" fill="#b9e860"/>
      <path d="M2 57 H7 M3 60 H8 M6 63 H11" stroke="#8895a4" stroke-width="1.6"/>
    </g>
  </g>`;
}

export const mayaFigure=`<svg viewBox="0 0 144 202" aria-hidden="true" focusable="false" class="maya-figure" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="ma-coat" x1="0" x2=".95" y1=".1" y2=".6">
      <stop stop-color="#455065"/><stop offset=".36" stop-color="#242e43"/><stop offset="1" stop-color="#10192a"/>
    </linearGradient>
    <linearGradient id="ma-hair" x1=".2" x2=".8" y1="0" y2="1">
      <stop stop-color="#443747"/><stop offset=".38" stop-color="#241f32"/><stop offset="1" stop-color="#0e1426"/>
    </linearGradient>
    <linearGradient id="ma-trousers" x1="0" x2="1">
      <stop stop-color="#1c2335"/><stop offset=".65" stop-color="#313c50"/><stop offset="1" stop-color="#1a2437"/>
    </linearGradient>
    <radialGradient id="ma-skin" cx=".62" cy=".58" r=".65">
      <stop stop-color="#fff3dc"/><stop offset=".72" stop-color="#f8c7a8"/><stop offset="1" stop-color="#d58270"/>
    </radialGradient>
    <linearGradient id="ma-iris" x1=".5" y1="0" x2=".5" y2="1">
      <stop stop-color="#241b25"/><stop offset=".75" stop-color="#835331"/><stop offset="1" stop-color="#f3b25a"/>
    </linearGradient>
  </defs>
  <g stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="67" cy="195" rx="33" ry="5" fill="#122746" opacity=".17"/>
    <g class="maya-person">
      <g transform="translate(73 123) rotate(-5)">${leg('far')}</g>
      <g transform="translate(55 123) rotate(6)">${leg('near')}</g>
      <g class="maya-upper">
        <g class="maya-back-arm">
          <path d="M48 77 Q37 75 33 91 L28 108 Q33 119 48 121 L51 110 L41 104 L48 90Z" fill="url(#ma-coat)" stroke="#141828" stroke-width="2"/>
          <path d="M37 89 L34 102 L40 99 M34 110 L43 113" stroke="#536178" stroke-width="1.5" fill="none"/>
          <path d="M40 107 L36 114 L43 118 L47 109Z" fill="#b5ec5e"/>
        </g>
        <path d="M55 60 L74 62 L73 73 L84 78 L69 97 L47 77 L56 73Z" fill="#dc957e" stroke="#532f34" stroke-width="1.7"/>
        <path d="M58 67 L72 72 L73 66Z" fill="#ba7467"/>
        <path d="M42 79 L54 73 Q66 88 76 74 L84 77 L85 133 L40 133 L47 100Z" fill="#131b28"/>
        <path d="M54 77 Q64 94 76 77 L70 114 L54 115Z" fill="#263346"/>
        <path d="M51 71 L40 76 Q37 89 43 107 L37 134 L57 137 L61 100Z M76 70 L88 77 L83 109 L90 134 L70 137 L68 100Z" fill="url(#ma-coat)" stroke="#11192a" stroke-width="2.1"/>
        <path d="M52 72 L60 96 L46 86 L51 82 L45 79Z M76 71 L68 97 L82 85 L77 82 L82 78Z" fill="#111c29" stroke="#c3ef6c" stroke-width="1.9"/>
        <path d="M60 96 L56 134 M68 96 L71 134 M39 131 L51 133 M75 133 L87 130" fill="none" stroke="#ace450" stroke-width="1.85"/>
        <path d="M43 118 L51 114 M76 116 L83 119 M44 95 L51 97" fill="none" stroke="#75829a" stroke-width="1.8"/>
        <rect x="44" y="98" width="10" height="12" rx="1.6" fill="#d8e6e5" stroke="#101c29" stroke-width="1"/>
        <path d="M47 98 V94 H50 V98 M46 106 H52" fill="none" stroke="#88ac40" stroke-width="2"/>
        <path d="M46 101 H52" stroke="#324665" stroke-width="2"/>
        <g class="maya-head">
          <path d="M45 31 Q26 28 31 16 Q24 18 23 25 Q22 14 33 12 Q31 4 43 6 Q53 -1 61 10 Q74 15 62 29Z" fill="url(#ma-hair)" stroke="#151122" stroke-width="2"/>
          <path d="M33 18 Q43 8 52 10 M38 10 Q45 14 44 19 M54 12 L60 17" stroke="#745c5b" fill="none" stroke-width="1.6"/>
          <path d="M39 22 Q51 15 61 21" stroke="#bbef6a" stroke-width="3" fill="none"/>
          <path d="M42 63 Q29 58 34 39 Q35 17 64 16 Q91 14 95 39 Q98 53 89 60 L82 51 L48 60 L47 69 Q43 67 42 63Z" fill="url(#ma-hair)" stroke="#161224" stroke-width="2.2"/>
          <path d="M44 38 Q66 22 82 32 L90 42 L88 57 Q87 65 74 71 Q70 74 64 71 L48 61 Q41 64 39 55 Q37 49 44 50Z" fill="url(#ma-skin)" stroke="#672e34" stroke-width="1.45"/>
          <path d="M41 54 L45 58 M51 37 Q72 35 81 30 L88 42" stroke="#cf796c" stroke-width="2" fill="none" opacity=".72"/>
          <path d="M55 44 Q60 41 66 44 M79 43 Q84 40 87 43" stroke="#593339" stroke-width="1.7" fill="none" class="maya-brows"/>
          <g class="maya-eyes">
            <path d="M53 49 Q59 44 67 49 L66 54 Q58 58 54 53Z M78 49 Q83 44 88 48 L87 53 Q81 57 78 53Z" fill="#fffdf8"/>
            <ellipse cx="61.7" cy="51" rx="4.35" ry="5" fill="url(#ma-iris)"/>
            <ellipse cx="84" cy="50.7" rx="3.95" ry="4.8" fill="url(#ma-iris)"/>
            <path d="M51 47 L54 49 Q61 44 67 49 M78 49 Q83 44 88 48 L90 46" stroke="#291724" stroke-width="2.2" fill="none"/>
            <circle cx="60.4" cy="49.3" r="1.4" fill="white"/><circle cx="82.8" cy="49" r="1.35" fill="white"/>
          </g>
          <path class="maya-happy-eyes" d="M55 52 Q61 44 67 51 M78 51 Q83 44 88 51" fill="none" stroke="#40202b" stroke-width="2.1"/>
          <path d="M72 54 L74 57 L72 58" stroke="#ce8275" stroke-width="1.1" fill="none"/>
          <path class="maya-smile" d="M66 62 Q71 65 77 61 Q72 68 66 62Z" fill="#b74e52" stroke="#9e4145" stroke-width="1.1"/>
          <path class="maya-oh" d="M68 64 Q72 62 75 64" stroke="#9c4644" stroke-width="1.8" fill="none"/>
          <path d="M53 57 L60 58 M82 57 L85 56" stroke="#ea9286" stroke-width="2.5" opacity=".55"/>
          <path d="M37 48 Q29 23 57 18 Q76 12 86 26 Q99 36 90 53 L88 39 Q78 37 74 27 Q73 36 60 40 Q67 34 66 31 Q59 37 47 43 Q45 56 52 66 Q42 60 42 44Z" fill="url(#ma-hair)" stroke="#181325" stroke-width="1.35"/>
          <path d="M43 33 Q51 20 68 20 M48 34 Q58 30 63 25 M78 22 Q88 28 89 34" stroke="#65505b" stroke-width="1.9" fill="none"/>
          <path d="M48 24 Q56 18 66 18 M38 32 L36 38 M80 22 L86 27" stroke="#987760" stroke-width="1.3" fill="none"/>
          <path d="M50 41 Q47 53 55 59 Q60 65 54 70 M32 52 Q25 60 36 69 M90 41 Q95 61 87 66" fill="none" stroke="#302034" stroke-width="1.4"/>
          <circle cx="44" cy="60" r="2" fill="#faf7ae"/>
          <path d="M44 62 L44 67" stroke="#dcfb79" stroke-width="1.8"/>
        </g>
        <g class="maya-arm">
          <path d="M82 76 Q76 80 81 90 L101 93 L108 90 L108 77Z" fill="url(#ma-coat)" stroke="#151a2b" stroke-width="2"/>
          <path d="M84 78 L100 79 M94 90 L97 85" fill="none" stroke="#53647b" stroke-width="2"/>
          <g class="maya-elbow">
            <path d="M100 78 Q111 75 124 78 L124 89 L105 92 L101 90" fill="url(#ma-coat)" stroke="#161d2e" stroke-width="2"/>
            <path d="M119 78 L119 89" stroke="#bce866" stroke-width="2.8"/>
            <path d="M124 80 Q126 78 131 78 L136 80 Q138 85 134 88 L128 88 L124 87Z" fill="#f3be99" stroke="#784342" stroke-width="1.5"/>
            <path class="maya-finger" d="M129 78 H141 Q144 80 141 82 H132" fill="#f6c6a4" stroke="#80474b" stroke-width="1.25"/>
            <path d="M133 85 L136 85" stroke="#ab6457" stroke-width="1.1"/>
          </g>
        </g>
        <g class="maya-cup">
          <path d="M85 76 Q98 73 94 82 Q92 85 85 84" stroke="#314458" stroke-width="3" fill="none"/>
          <path d="M68 74 H88 L86 90 H70Z" fill="#aee55a" stroke="#2b3843" stroke-width="2"/>
          <path d="M68 74 H88" stroke="#503329" stroke-width="3"/>
          <path d="M74 81 L78 85 L83 78" stroke="#42513a" stroke-width="2" fill="none"/>
          <path class="maya-steam" d="M80 70 Q73 67 81 62 M85 71 Q91 66 87 63" fill="none" stroke="#91b5bd" stroke-width="2"/>
        </g>
      </g>
    </g>
    <g class="maya-stars" fill="#b1e83c" stroke="#658018" stroke-width="1">
      <path d="M111 12 L114 22 L123 25 L114 28 L111 38 L108 28 L99 25 L108 22Z"/>
      <path d="M16 40 L18 47 L25 49 L18 51 L16 58 L14 51 L7 49 L14 47Z"/>
    </g>
  </g>
</svg>`;
