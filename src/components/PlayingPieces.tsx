import { memo, type CSSProperties, type ReactNode } from 'react';
import type { Rank, Suit } from '../types/game';
import './PlayingPieces.css';

const shapes: Record<Suit, string> = {
    '♠': 'M50 0C39 18 4 34 4 57C4 81 32 90 47 69Q46 88 33 98H67Q54 88 53 69C68 90 96 81 96 57C96 34 61 18 50 0Z',
    '♥': 'M50 98C43 81 2 59 2 30C2 3 34 -6 50 20C66 -6 98 3 98 30C98 59 57 81 50 98Z',
    '♦': 'M50 0Q69 32 92 50Q69 68 50 100Q31 68 8 50Q31 32 50 0Z',
    '♣': 'M47 68C33 94 2 82 2 60C2 45 13 34 31 38C20 18 32 1 50 1C68 1 80 18 69 38C87 34 98 45 98 60C98 82 67 94 53 68Q55 89 68 98H32Q45 89 47 68Z',
};

export function Pip({ suit = '♠' }: { suit?: Suit }) {
    return <svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true"><path d={shapes[suit]} /></svg>;
}

function Ace() {
    return (
        <g transform="translate(49 88) scale(1.82)">
            <path d={shapes['♠']} fill="currentColor" />
            <path d={shapes['♠']} transform="translate(-3 -3) scale(1.06)" stroke="#b7954e" fill="none" strokeWidth=".65" />
            <g fill="#e4c37c">
                {[0, 1].map(i => <g key={i} transform={i ? 'translate(100 0) scale(-1 1)' : ''}>
                    <path d="M50 5C38 23 8 37 8 57C8 79 35 84 45 65C37 76 20 81 13 67C4 46 31 31 42 18Z" />
                    <path d="M47 15C44 28 25 38 26 52C26 43 41 38 45 32C32 51 57 58 38 69C45 60 34 58 35 49C32 56 39 60 35 65C29 72 16 68 17 58C18 50 28 50 28 56C28 61 21 61 23 56C20 58 22 64 27 63C35 61 23 53 31 42C22 49 14 47 14 62C9 44 42 28 47 15Z" />
                    <path d="M46 30C47 26 49 23 50 22V57C47 50 40 46 43 38L45 41Q50 34 46 30M50 63L47 81L50 89Z" />
                    <path d="M44 94L48 86L49 94ZM23 71L27 70L31 71L27 72ZM38 79L41 76L44 74L42 77Z" />
                    <circle cx="19" cy="68" r="1" /><circle cx="15" cy="63" r=".8" />
                </g>)}
            </g>
        </g>
    );
}

// Mirrored court illustrations leave the two rank corners unobstructed.
function Court({ rank }: { rank: Rank }) {
    const queen = rank === 'Q';
    const king = rank === 'K';
    const gold = '#c79136';
    const ink = '#142632';
    const red = '#aa2032';
    const ivory = '#fff2cc';
    return (
        <g stroke={ink} strokeWidth="4" strokeLinejoin="round">
            <rect x="75" y="21" width="130" height="350" rx="5" fill={ivory} />
            {['', 'rotate(180 140 196)'].map(turn => (
                <g key={turn} transform={turn}>
                    <path d="M80 190V62L113 28H80M199 28H171L199 56Z" fill="currentColor" stroke="none" />
                    <path d="M101 85Q92 103 98 136L85 172L152 162L175 77Z" fill={queen ? gold : ink} />
                    <path d="M126 66H166L170 91L179 104L167 108L164 128L150 132L157 161H115L133 119L122 105L114 90Z" fill={ivory} />
                    <path d="M144 89Q150 83 161 89L154 94ZM151 116L164 115" fill={ink} strokeWidth="2.5" />
                    <path d="M129 75Q113 117 104 109Q114 138 97 146M117 79Q97 94 108 105" fill="none" stroke={queen ? ivory : gold} strokeWidth="3.3" />
                    {king && <path d="M133 99Q151 111 168 106L165 147L155 164L129 132Z" fill={ink} />}
                    {rank === 'J' ? <path d="M86 70Q101 29 146 39Q172 40 185 66L169 78H101Z" fill={red} />
                        : <path d="M104 74L91 36L118 53L138 27L156 53L180 36L169 74Z" fill={gold} />}
                    <path d="M100 65H174V79H100Z" fill={gold} />
                    <path d="M129 72L139 63L149 72L139 81Z" fill={red} strokeWidth="2" />
                    <path d="M77 196V169L120 134L203 194V198Z" fill="currentColor" />
                    <path d="M78 178L113 151L126 162L86 196H78ZM151 161L170 144L203 167V196Z" fill={gold} />
                    <path d="M94 196L134 168L176 196M119 196L135 185L153 196" stroke={ivory} fill="none" strokeWidth="6" />
                    <path d="M190 158V93" strokeWidth="6" />
                    {queen ? <circle cx="190" cy="94" r="12" fill={red} /> :
                        <path d="M190 75L199 95L190 114L181 95Z" fill={gold} />}
                </g>
            ))}
        </g>
    );
}

// Coordinates are in the card's print space. Lower pips read from the other seat.
function pipLayout(n: number) {
    const positions: number[][] = [];
    const rows = n >= 9 ? [54, 143, 231, 320] : n >= 6 ? [54, 187, 320] : [62, 312];
    for (const y of rows) {
        if (n < 4) positions.push([140, y]);
        else positions.push([84, y], [196, y]);
    }
    if ([3, 5, 9].includes(n)) positions.push([140, 187]);
    if ([7, 8, 10].includes(n)) positions.push([140, n === 10 ? 98 : 120]);
    if ([8, 10].includes(n)) positions.push([140, n === 10 ? 276 : 254]);
    return positions;
}

export const CardPrint = memo(function CardPrint({ suit, rank, hero = false }: { suit: Suit; rank: Rank; hero?: boolean }) {
    const scale = hero ? 0.35 : 0.43;
    const inset = hero ? 29 : 33;
    return (
        <svg viewBox="0 0 280 392" className="card-print" aria-hidden="true" color={suit === '♥' || suit === '♦' ? '#c51b2e' : '#101c21'}>
            {['', 'rotate(180 140 196)'].map(transform => (
                <g key={transform} transform={transform} fill="currentColor">
                    <text x={inset} y={hero ? 65 : 81} fontFamily="Georgia,serif" fontSize={hero ? 64 : 78} fontWeight="bold" textAnchor="middle"
                        textLength={rank === '10' ? inset * 1.8 : undefined} lengthAdjust="spacingAndGlyphs">{rank}</text>
                    <path d={shapes[suit]} transform={`translate(${inset - scale * 50} ${hero ? 72 : 86}) scale(${scale})`} />
                </g>
            ))}
            {rank === 'A' ? suit === '♠' ? <Ace /> : <path fill="currentColor" d={shapes[suit]} transform="translate(66 122) scale(1.48)" />
                : Number(rank) ? <g transform={hero ? 'translate(6 9) scale(.96 1)' : 'translate(41 31) scale(.71 .88)'}>
                    {pipLayout(Number(rank)).map(([x, y], i) => (
                        <path key={i} fill="currentColor" d={shapes[suit]}
                            transform={`translate(${x} ${y}) rotate(${y > 187 ? 180 : 0}) scale(.58) translate(-50 -50)`} />
                    ))}
                </g> : <Court rank={rank} />}
        </svg>
    );
});

export function CasinoChip({ color, children, count = 1, angle = 0 }: {
    color: string; children?: ReactNode; count?: number; angle?: number;
}) {
    return (
        <span className="casino-chip" style={{ '--clay': color } as CSSProperties}>
            {Array.from({ length: count }, (_, i) => (
                <span key={i} className="chip-disc" style={{ '--turn': `${angle + 11 * i}deg`, bottom: `${i * 7.5}%` } as CSSProperties}>
                    {i === count - 1 && <span className="chip-core">{children ?? <Pip />}</span>}
                </span>
            ))}
        </span>
    );
}
