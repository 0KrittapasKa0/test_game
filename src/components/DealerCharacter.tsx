import { memo, useLayoutEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { dealerPose, type DealerAction, type DealerPose } from '../utils/dealerAnimation';
import type { DealerVariant } from '../types/game';
import { dealerSpriteAsset } from '../utils/gameArt';
import { loadSettings } from '../utils/storage';
import { paintDealer } from './dealerRig';
import './DealerCharacter.css';

const labels: Record<DealerAction, string> = {
    idle: 'รอผู้เล่น', bet: 'รับเดิมพัน', shuffle: 'กำลังสับไพ่', deal: 'กำลังแจกไพ่',
    offer: 'เชิญผู้เล่นตัดสินใจ', consider: 'ดูไพ่', draw: 'แจกไพ่ใบที่สาม', stand: 'หยุด',
    reveal: 'เปิดไพ่', pok: 'เปิดไพ่ป๊อก', win: 'เก็บชิป', lose: 'จ่ายชิป', tie: 'คืนชิป',
};

// The arms lead, the gaze follows. Time constants are independent of frame rate.
function follow(previous: DealerPose, pose: DealerPose, dt: number) {
    const arm = 1 - Math.exp(-dt / (pose.grip === 'deck' ? 22 : 55));
    for (const joint of ['near', 'pack'] as const) {
        for (const key of ['x', 'y', 'lift', 'reach'] as const) {
            pose[joint][key] = previous[joint][key] + (pose[joint][key] - previous[joint][key]) * arm;
        }
    }
    // Finish lowering both arms before switching to the interlaced fingers.
    if (pose.grip === 'rest' && (pose.near.lift > 4 || pose.pack.lift > 4)) {
        pose.grip = previous.grip;
    }
    const body = 1 - Math.exp(-dt / 90);
    for (const key of ['lean', 'look', 'tilt', 'dip', 'focus', 'concern'] as const) {
        pose[key] = previous[key] + (pose[key] - previous[key]) * body;
    }
}

export default memo(function DealerCharacter({ action, cue = 0, direction = 0, variant = 'male' }: {
    action: DealerAction;
    cue?: number;
    direction?: number;
    variant?: DealerVariant;
}) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const signal = useRef({ action, cue, direction, start: 0 });
    const redraw = useRef<() => void>(null);
    const quality = loadSettings().graphicQuality;
    const reduced = useReducedMotion() || quality === 'LOW';

    useLayoutEffect(() => {
        const start = performance.now();
        signal.current = { action, cue, direction, start };
        redraw.current?.();
    }, [action, cue, direction]);

    useLayoutEffect(() => {
        const element = canvas.current;
        const ctx = element?.getContext('2d');
        if (!ctx || !element) return;
        const sheet = new Image();
        const back = new Image();
        let frame = 0;
        let previous: DealerPose | undefined;
        let last = 0;
        let greeted = false;
        let nextBlink = performance.now() + 1850;
        const draw = (now: number) => {
            if (!sheet.naturalWidth) return;
            const current = signal.current;
            const age = now - current.start;
            const elapsed = now - last;
            const interval = quality === 'STANDARD' || age > 2050 ? 32 : 15;
            if (!reduced) frame = requestAnimationFrame(draw);
            if (elapsed < interval && !reduced) return;
            if (current.action !== 'idle') greeted = true;
            const time = current.action === 'idle' && greeted ? age + 1600 : age;
            const pose = dealerPose(current, reduced ? 1600 : time, reduced ? 0 : now);
            if (previous && !reduced) follow(previous, pose, elapsed);
            const blink = reduced ? 0 : Math.max(0, 1 - Math.abs(now - nextBlink) / 85);
            if (now > nextBlink + 105) nextBlink = now + 2550 + 2800 * Math.random();
            paintDealer(ctx, sheet, back, variant, pose, blink);
            if (!element.dataset.ready) element.dataset.ready = 'true';
            previous = pose;
            last = now;
        };
        const refresh = () => {
            cancelAnimationFrame(frame);
            draw(performance.now());
        };
        redraw.current = refresh;
        sheet.onload = refresh;
        back.onload = refresh;
        sheet.src = dealerSpriteAsset(variant);
        back.src = import.meta.env.BASE_URL + 'cards/brocade.svg';
        return () => {
            cancelAnimationFrame(frame);
            redraw.current = null;
            sheet.onload = back.onload = null;
        };
    }, [variant, quality, reduced]);

    return (
        <div className="dealer-character" data-gesture={action} role="img" aria-label={'เจ้ามือ' + labels[action]}>
            <canvas ref={canvas} width={440} height={396} style={{ backgroundImage: 'url("' + dealerSpriteAsset(variant) + '")' }} />
            <span data-deck-origin data-dealer-release style={{ left: (51 + direction * 10) + '%' }} />
        </div>
    );
});
