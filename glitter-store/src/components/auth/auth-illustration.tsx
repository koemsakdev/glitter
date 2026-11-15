/**
 * Shopping scene for the sign-in pages' side panel: a phone showing the shop,
 * a shopping bag, beauty products, a heart, a price tag and a delivered box.
 * Every colour is derived from the theme colour (--brand), so it follows the
 * shop's colour and sits on the panel in light and dark mode alike.
 */
export function AuthIllustration({ className }: { className?: string }) {
    const tint = (pct: number) => ({
        fill: `color-mix(in oklab, var(--brand), white ${pct}%)`,
    });
    const shade = (pct: number) => ({
        fill: `color-mix(in oklab, var(--brand), black ${pct}%)`,
    });
    return (
        <svg
            viewBox="0 0 420 360"
            className={className}
            aria-hidden
            role="presentation"
        >
            {/* soft backdrop */}
            <circle cx="210" cy="180" r="150" fill="white" opacity="0.08" />
            <circle cx="210" cy="180" r="112" fill="white" opacity="0.08" />
            <ellipse
                cx="210"
                cy="326"
                rx="170"
                ry="16"
                fill="black"
                opacity="0.12"
            />

            {/* phone */}
            <g transform="rotate(-6 200 175)">
                <rect
                    x="138"
                    y="42"
                    width="128"
                    height="250"
                    rx="22"
                    fill="#18181b"
                />
                <rect
                    x="145"
                    y="50"
                    width="114"
                    height="234"
                    rx="16"
                    fill="white"
                />
                <rect
                    x="186"
                    y="56"
                    width="32"
                    height="6"
                    rx="3"
                    fill="#18181b"
                />
                {/* shop header */}
                <rect
                    x="154"
                    y="72"
                    width="48"
                    height="8"
                    rx="4"
                    style={shade(10)}
                />
                <circle cx="246" cy="76" r="6" style={tint(70)} />
                {/* product card */}
                <rect
                    x="154"
                    y="90"
                    width="96"
                    height="86"
                    rx="12"
                    style={tint(82)}
                />
                <g transform="translate(202 133)">
                    {/* lipstick on the card */}
                    <rect
                        x="-9"
                        y="2"
                        width="18"
                        height="26"
                        rx="3"
                        style={shade(25)}
                    />
                    <rect
                        x="-7"
                        y="-12"
                        width="14"
                        height="16"
                        rx="2"
                        fill="#f4f4f5"
                    />
                    <path
                        d="M-6 -12 L-6 -26 Q0 -34 6 -24 L6 -12 Z"
                        style={shade(5)}
                    />
                </g>
                <rect
                    x="154"
                    y="186"
                    width="70"
                    height="7"
                    rx="3.5"
                    fill="#d4d4d8"
                />
                <rect
                    x="154"
                    y="199"
                    width="44"
                    height="7"
                    rx="3.5"
                    style={shade(15)}
                />
                {/* colour swatches */}
                <circle cx="160" cy="220" r="6" style={shade(20)} />
                <circle cx="176" cy="220" r="6" fill="#a1a1aa" />
                <circle cx="192" cy="220" r="6" style={tint(55)} />
                {/* add to cart */}
                <rect
                    x="154"
                    y="236"
                    width="96"
                    height="26"
                    rx="13"
                    style={shade(5)}
                />
                <rect
                    x="184"
                    y="246"
                    width="36"
                    height="6"
                    rx="3"
                    fill="white"
                    opacity="0.9"
                />
            </g>

            {/* shopping bag */}
            <g transform="translate(262 168)">
                <path
                    d="M14 22 Q14 -8 38 -8 Q62 -8 62 22"
                    fill="none"
                    stroke="#18181b"
                    strokeWidth="6"
                    strokeLinecap="round"
                />
                <path d="M0 20 H76 L84 130 H-8 Z" style={shade(28)} />
                <path d="M76 20 L84 130 L92 122 L84 26 Z" style={shade(45)} />
                {/* heart on the bag */}
                <path
                    d="M38 92 C20 78 14 66 22 58 C28 52 36 55 38 61 C40 55 48 52 54 58 C62 66 56 78 38 92 Z"
                    fill="white"
                    opacity="0.92"
                />
            </g>

            {/* perfume bottle */}
            <g transform="translate(84 200)">
                <rect
                    x="12"
                    y="-14"
                    width="22"
                    height="16"
                    rx="3"
                    fill="#18181b"
                />
                <rect
                    x="0"
                    y="0"
                    width="46"
                    height="62"
                    rx="12"
                    fill="white"
                    opacity="0.9"
                />
                <rect
                    x="6"
                    y="18"
                    width="34"
                    height="30"
                    rx="8"
                    style={tint(45)}
                />
                <rect x="14" y="27" width="18" height="4" rx="2" fill="white" />
            </g>

            {/* cream jar */}
            <g transform="translate(118 268)">
                <rect
                    x="0"
                    y="0"
                    width="56"
                    height="16"
                    rx="6"
                    style={shade(18)}
                />
                <rect
                    x="4"
                    y="14"
                    width="48"
                    height="28"
                    rx="8"
                    fill="white"
                    opacity="0.92"
                />
                <rect
                    x="14"
                    y="24"
                    width="28"
                    height="6"
                    rx="3"
                    style={tint(40)}
                />
            </g>

            {/* delivered box with a check */}
            <g transform="translate(322 66)">
                <rect
                    x="0"
                    y="0"
                    width="58"
                    height="46"
                    rx="8"
                    fill="#fbbf77"
                />
                <rect
                    x="0"
                    y="0"
                    width="58"
                    height="12"
                    rx="6"
                    fill="#f59e0b"
                />
                <rect
                    x="25"
                    y="0"
                    width="8"
                    height="46"
                    fill="#fde7c4"
                    opacity="0.8"
                />
                <circle cx="56" cy="44" r="13" fill="#10b981" />
                <path
                    d="M50 44 L54.5 48.5 L62 40"
                    fill="none"
                    stroke="white"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            </g>

            {/* price tag */}
            <g transform="translate(46 88) rotate(-14)">
                <path
                    d="M0 10 Q0 0 10 0 H52 L72 22 L52 44 H10 Q0 44 0 34 Z"
                    fill="white"
                />
                <circle cx="58" cy="22" r="5" style={tint(55)} />
                <rect
                    x="12"
                    y="13"
                    width="28"
                    height="7"
                    rx="3.5"
                    style={shade(10)}
                />
                <rect
                    x="12"
                    y="25"
                    width="18"
                    height="6"
                    rx="3"
                    fill="#d4d4d8"
                />
            </g>

            {/* floating heart */}
            <g transform="translate(300 28)">
                <circle cx="0" cy="0" r="18" fill="white" />
                <path
                    d="M0 8 C-9 1 -12 -5 -8 -9 C-5 -12 -1 -10 0 -7 C1 -10 5 -12 8 -9 C12 -5 9 1 0 8 Z"
                    style={shade(5)}
                />
            </g>

            {/* small dots */}
            <circle cx="110" cy="54" r="5" fill="white" opacity="0.5" />
            <circle cx="380" cy="190" r="6" fill="white" opacity="0.4" />
            <circle cx="60" cy="300" r="4" fill="white" opacity="0.5" />
        </svg>
    );
}
