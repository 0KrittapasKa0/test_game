import { useLayoutEffect, useRef } from 'react';
import { loadSettings } from '../utils/storage';
import { formatChips } from '../utils/formatChips';
import { chipColor } from '../utils/chipColors';
import { CasinoChip } from './PlayingPieces';

interface ChipStackProps {
    amount: number;
    fromSeat?: { x: number; y: number };
    local?: boolean;
    chipPresets?: number[];
    category?: string;
}

export default function ChipStack({ amount, fromSeat, local, chipPresets = [10, 20, 50, 100], category = 'STANDARD' }: ChipStackProps) {
    const tier = Math.max(0, chipPresets.filter(value => value <= amount).length - 1);
    let remainder = amount;
    let count = 0;
    for (let i = tier; i >= 0; i--) {
        count += Math.floor(remainder / chipPresets[i]);
        remainder %= chipPresets[i];
    }
    count = Math.min(6, count + (remainder > 0 ? 1 : 0));
    const ref = useRef<HTMLDivElement>(null);
    const previous = useRef(0);
    const x = fromSeat?.x;
    const y = fromSeat?.y;

    useLayoutEffect(() => {
        const el = ref.current;
        const table = el?.closest('[data-card-table]');
        if (!el || !table || x == null || y == null || loadSettings().graphicQuality === 'LOW'
            || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const delta = amount - previous.current || amount;
        previous.current = amount;
        const token = local && el.closest('.play-room')?.querySelector('[data-denomination="' + delta + '"]');
        const source = token ? token.getBoundingClientRect() : null;
        const bounds = table.getBoundingClientRect();
        const target = el.getBoundingClientRect();
        const dx = (source ? source.left + source.width / 2 : bounds.left + x * bounds.width / 100) - target.left - target.width / 2;
        const dy = (source ? source.top + source.height / 2 : bounds.top + y * bounds.height / 100) - target.top - target.height / 2;
        const animation = el.animate([
            { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(-23deg) scale(1.26)', opacity: .65 },
            { transform: 'translate(' + dx * .27 + 'px,' + (dy * .27 - 14) + 'px) rotate(8deg) scale(1.14)', offset: .52, opacity: 1 },
            { transform: 'translateY(2px) scale(.98)', offset: .86 },
            { transform: 'none' },
        ], { duration: 330, easing: 'ease-out' });
        return () => animation.cancel();
    }, [amount, local, x, y]);

    return (
        <div ref={ref} className="wager">
            <CasinoChip color={chipColor(tier, category)} angle={tier * 13} count={count} />
            <span>{formatChips(amount)}</span>
        </div>
    );
}
