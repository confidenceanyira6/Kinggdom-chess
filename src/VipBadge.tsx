// VIP Verified Member badge, drawn as SVG so it stays sharp at any size.
export default function VipBadge({ size = 64 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label="Kinggdom VIP verified member">
    <defs>
      <linearGradient id="vg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f7e3a1" /><stop offset=".5" stopColor="#d4a646" /><stop offset="1" stopColor="#8c661d" /></linearGradient>
      <path id="vt" d="M36 100a64 64 0 0 1 128 0" /><path id="vb" d="M27 100a73 73 0 0 0 146 0" />
    </defs>
    <path d="M100 3 126 18 160 18 170 46 188 68 197 100 188 132 170 154 160 182 126 182 100 197 74 182 40 182 30 154 12 132 3 100 12 68 30 46 40 18 74 18Z" fill="#12301f" stroke="url(#vg)" strokeWidth="5" />
    <circle cx="100" cy="100" r="83" fill="none" stroke="url(#vg)" strokeWidth="2" />
    <circle cx="100" cy="100" r="57" fill="none" stroke="url(#vg)" strokeWidth="2" />
    <g fill="url(#vg)" fontFamily="'Playfair Display',serif" fontWeight="700" textAnchor="middle">
      <text fontSize="13"><textPath href="#vt" startOffset="50%">VIP VERIFIED MEMBER</textPath></text>
      <text fontSize="12"><textPath href="#vb" startOffset="50%">KINGGDOM VIP • VERIFIED</textPath></text>
      <text x="21" y="105" fontSize="14">✦</text><text x="179" y="105" fontSize="14">✦</text>
    </g>
    <path fill="url(#vg)" d="M97 50h6v6h6v6h-6v7h-6v-7h-6v-6h6zM80 69l11 8 9-9 9 9 11-8-6 22H86zM87 93h26v6h-5l7 33h-30l7-33h-5zM80 134h40v7h-40zM74 143h52v9H74z" />
    <path d="M80 106 97 122 137 76" fill="none" stroke="#12301f" strokeWidth="15" />
    <path d="M80 106 97 122 137 76" fill="none" stroke="url(#vg)" strokeWidth="9" />
  </svg>;
}
