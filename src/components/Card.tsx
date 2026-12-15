import { memo, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { motion, useAnimationControls, useReducedMotion, type Transition } from 'framer-motion';
import { CardPrint } from './PlayingPieces';
import { loadSettings } from '../utils/storage';
import { CARD_FLIGHT_SECONDS } from '../utils/dealAnimation';
import type { Card as CardType } from '../types/game';

interface CardProps {
    card: CardType;
    faceDown?: boolean;
    delay?: number;
    small?: boolean;
    dealFromDeck?: boolean;
}

const faceStyle: CSSProperties = {
    backfaceVisibility: 'hidden',
    WebkitBackfaceVisibility: 'hidden',
    borderRadius: '8% / 5.7%',
    background: 'linear-gradient(135deg,#fffef8,#f4ecda)',
    boxShadow: '0 1px #b5a88e, 0 2px #75684f, 0 4px 8px #00120c77',
};

function Card({ card, faceDown = false, delay = 0, small = false, dealFromDeck = false }: CardProps) {
    const elementRef = useRef<HTMLDivElement>(null);
    const controls = useAnimationControls();
    const reducedMotion = useReducedMotion() || loadSettings().graphicQuality === 'LOW';
    // Capture the mount event: subsequent reveals must not replay the flight.
    const entry = useRef({ dealFromDeck, delay, reducedMotion });
    useLayoutEffect(() => {
        const element = elementRef.current;
        if (!element) return;
        controls.set({ x: 0, y: 0, rotate: 0, scale: 1, opacity: 0 });
        const origin = element.closest('[data-card-table]')?.querySelector('[data-deck-origin]');
        if (entry.current.dealFromDeck && origin && !entry.current.reducedMotion) {
            const destination = element.getBoundingClientRect();
            const source = origin.getBoundingClientRect();
            // Hands can be inside scaled seat panels: convert viewport pixels to local units.
            const parentScale = destination.width / element.offsetWidth || 1;
            const x = (source.left + source.width / 2 - destination.left - destination.width / 2) / parentScale;
            const y = (source.top + source.height / 2 - destination.top - destination.height / 2) / parentScale;
            const rotation = x > 0 ? -27 : 27;
            const fromScale = source.width / destination.width;
            controls.set({ x, y, rotate: 0, scale: fromScale, opacity: 1 });
            void controls.start({
                x: [x, x * .55, x * .09, 0],
                y: [y, y * .55 - 28, y * .09 - 6, 0],
                rotate: [0, rotation, rotation * .3, 0],
                scale: [fromScale, 1.12, 1.025, 1],
                transition: { duration: CARD_FLIGHT_SECONDS, times: [0, .34, .75, 1], ease: 'linear' },
            });
        } else {
            controls.set({ x: 0, y: entry.current.reducedMotion ? 0 : -18, scale: 1, opacity: 0 });
            void controls.start({ y: 0, opacity: 1, transition: { duration: 0.2, delay: entry.current.delay } });
        }
        return () => controls.stop();
    }, [controls]);
    const transition: Transition = { duration: reducedMotion ? 0 : .38, ease: [.22,.65,.29,1] };
    const imageClass = 'absolute inset-0 w-full h-full';
    const base = `${import.meta.env.BASE_URL}cards/`;

    return (
        <motion.div
            ref={elementRef}
            className={small ? 'playing-card small' : 'playing-card'}
            role="img"
            aria-label={faceDown ? 'ไพ่คว่ำ' : `${card.rank}${card.suit}`}
            initial={{ opacity: 0 }}
            animate={controls}
            style={{ perspective: 1000, WebkitPerspective: 1000 }}
        >
            <motion.div
                className="w-full h-full relative"
                initial={{ rotateY: reducedMotion && !faceDown ? 0 : 180 }}
                animate={{ rotateY: faceDown ? 180 : 0 }}
                transition={{ ...transition, delay: reducedMotion ? 0 : dealFromDeck ? CARD_FLIGHT_SECONDS - .085 : delay }}
                style={{ transformStyle: 'preserve-3d', WebkitTransformStyle: 'preserve-3d' }}
            >
                <div className={imageClass} aria-hidden="true" style={{ ...faceStyle, transform: 'translateZ(.6px)' }}>
                    {!faceDown && <CardPrint suit={card.suit} rank={card.rank} />}
                </div>
                <img
                    className={imageClass}
                    src={`${base}brocade.svg`}
                    alt=""
                    draggable={false}
                    decoding="async"
                    width={164}
                    height={230}
                    style={{ ...faceStyle, transform: 'rotateY(180deg) translateZ(1px)' }}
                />
            </motion.div>
        </motion.div>
    );
}

export default memo(Card);
