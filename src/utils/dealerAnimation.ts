import type { DealerVariant, GamePhase, Player } from '../types/game';
import { CARD_DEAL_INTERVAL_MS, DEALER_RELEASE_MS, DECK_SHUFFLE_MS } from './dealAnimation';

export function randomDealerVariant(): DealerVariant {
    return Math.random() < 0.5 ? 'female' : 'male';
}

export type DealerAction = 'idle' | 'bet' | 'shuffle' | 'deal' | 'offer' | 'consider'
    | 'draw' | 'stand' | 'reveal' | 'pok' | 'win' | 'lose' | 'tie';

export function getDealerAction(
    phase: GamePhase | 'WAITING', cardsDealt: number, pot: number, dealer: Player, active?: Player,
): DealerAction {
    if (phase === 'BETTING' && pot > 0) return 'bet';
    if (phase === 'DEALING') {
        if (!cardsDealt) return 'shuffle';
        return active ? 'deal' : 'consider';
    }
    if (phase === 'SHOWDOWN') return dealer.hasPok ? 'pok' : 'reveal';
    if (phase === 'ROUND_END') return dealer.result === 'win' ? 'win' : dealer.result === 'lose' ? 'lose' : 'tie';
    if ((phase === 'PLAYER_ACTION' || phase === 'AI_ACTION') && active) {
        if (active.hasActed) return active.cards.length === 3 ? 'draw' : 'stand';
        return active.isDealer ? 'consider' : 'offer';
    }
    return 'idle';
}

export interface DealerCue {
    action: DealerAction;
    cue: number;
    direction: number;
}

export interface ArmPose {
    x: number;
    y: number;
    lift: number;
    reach: number;
}

export interface DealerPose {
    near: ArmPose;
    pack: ArmPose;
    grip: 'rest' | 'open' | 'invite' | 'deck' | 'hold';
    packet: number;
    focus: number;
    concern: number;
    look: number;
    dip: number;
    tilt: number;
    lean: number;
}

const arm = (x: number, y: number, lift = 0, reach = 1): ArmPose => ({ x, y, lift, reach });

function smooth(t: number) {
    const u = Math.min(1, Math.max(0, t));
    return u * u * (3 - 2 * u);
}

// A gesture can have different attack, hold and recovery durations.
function beat(ms: number, start: number, peak: number, hold: number, end: number) {
    return smooth((ms - start) / (peak - start)) * (1 - smooth((ms - hold) / (end - hold)));
}

// Elbow positions in the 160-unit portrait. Lift is the angle of the
// forearm above horizontal. Reach shortens as the player sees it end-on.
export function dealerPose({ action, cue, direction }: DealerCue, ms: number, clock: number): DealerPose {
    const breath = Math.sin(clock / 644) + .24 * Math.sin(clock / 409);
    const sweep = Math.sin(clock / 1700) * .35;
    const pose: DealerPose = {
        near: arm(27, 147), pack: arm(136, 147), grip: 'rest', packet: 0, focus: 0, concern: 0,
        look: sweep, dip: .12 + .09 * breath, tilt: 1.4 * Math.sin(clock / 1310), lean: .009 * breath,
    };
    const d = direction;
    const nod = beat(ms, 55, 315, 365, 745);
    const open = (amount: number) => {
        pose.grip = 'open';
        const lift = 12 + amount * 48;
        pose.near = arm(27 - 4 * amount, 147 - 8 * amount, lift, 1.08);
        pose.pack = arm(136 + 3 * amount, 147 - 6 * amount, lift - amount * 7, 1.04);
    };

    switch (action) {
        case 'idle': {
            // Welcome, then settle. Long waits get a slight head turn and a second glance at the felt.
            const welcome = beat(ms, 0, 480, 820, 1420);
            if (welcome > .12) open(welcome);
            pose.dip += .72 * nod + .58 * beat(ms % 11200, 4600, 5180, 5520, 6100);
            pose.tilt += 3 * welcome;
            pose.lean += .055 * welcome;
            break;
        }
        case 'bet':
            pose.dip += .8 * nod;
            pose.look += d * nod;
            pose.lean += .045 * nod;
            pose.tilt -= 3 * nod;
            break;
        case 'shuffle': {
            const t = Math.min(1, ms / DECK_SHUFFLE_MS);
            const cut = (.5 - .5 * Math.cos(6 * Math.PI * t)) * beat(t, 0, .12, .8, 1);
            const slide = 4 * Math.sin(6 * Math.PI * t);
            pose.grip = 'deck';
            pose.packet = 6;
            pose.near = arm(22 + slide - 5 * cut, 144 - 9 * cut, 29 + 22 * cut);
            pose.pack = arm(136 + 3 * cut + slide, 146, 16 - 10 * cut);
            pose.focus = .65;
            pose.dip = .97 - .6 * smooth((t - .76) / .24);
            pose.tilt = -4 + 1.6 * cut;
            pose.lean += .06;
            break;
        }
        case 'deal':
        case 'draw': {
            const release = DEALER_RELEASE_MS;
            const extend = beat(ms, 0, release + 26, release + 48, CARD_DEAL_INTERVAL_MS - 6);
            const flick = beat(ms, 42, release, release + 64, CARD_DEAL_INTERVAL_MS - 45);
            pose.grip = 'deck';
            pose.packet = ms < release ? 1 : 0;
            pose.near = arm(22 + (d * 10 + 5) * extend, 144 - 8 * extend,
                31 - 29 * flick + d * 3 * extend, 1 - (.15 - d * .07) * extend);
            pose.pack = arm(136 + 4 * extend, 146, 15 - 10 * extend);
            pose.look = d;
            pose.focus = .5;
            pose.dip = .27 + .32 * (1 - extend);
            pose.tilt = 3 * d;
            pose.lean += .03 + .045 * extend;
            pose.tilt += (cue % 2 ? 1 : -1) * extend;
            break;
        }
        case 'offer':
        case 'consider':
        case 'stand': {
            const offer = action === 'offer' ? beat(ms, 0, 380, 720, 1330) : 0;
            const tap = action === 'stand' ? beat(ms, 0, 130, 170, 410) : 0;
            pose.grip = offer > .14 ? 'invite' : 'hold';
            pose.near = arm(23 + (d * 10 + 3) * offer, 144 - 8 * offer + 3 * tap, 15 + 32 * offer - tap * 17, .94 + .09 * offer);
            pose.pack = arm(136, 146, 12);
            pose.look = d;
            pose.focus = action === 'consider' ? 1 : 0;
            pose.dip = action === 'consider' ? .87 + .12 * breath : .11 + .55 * nod;
            pose.tilt += (action === 'consider' ? -6 : d * 4 + 2 * offer);
            pose.lean += action === 'consider' ? .07 : .04 * offer;
            break;
        }
        case 'reveal':
        case 'pok': {
            const lift = beat(ms, 0, 370, 860, 1540);
            open(.33 + .63 * lift);
            pose.near.y -= lift * (action === 'pok' ? 13 : 5);
            pose.near.lift += lift * (action === 'pok' ? 15 : 4);
            pose.pack.y -= 5 * beat(ms, 160, 610, 770, 1320);
            pose.dip = .88 - .8 * smooth(ms / 550);
            if (action === 'reveal') pose.focus = lift;
            pose.tilt += (action === 'pok' ? 5 : -3) * lift;
            pose.lean += .09 * lift;
            break;
        }
        case 'win':
        case 'lose':
        case 'tie': {
            // Match the chip collection (0–560 ms) and payout (720–1340 ms).
            const collect = beat(ms, 0, 280, 355, 775);
            const pay = beat(ms, 520, 1060, 1270, 1940);
            if (ms < 1860) {
                open(.25 + .64 * collect + (action === 'win' ? .12 : .75) * pay);
                pose.near.y += collect * 5 - pay * 8;
                pose.pack.y += collect * 4 - pay * (action === 'tie' ? 8 : 3);
                pose.near.lift += 7 * pay - 24 * collect;
                pose.pack.lift -= 20 * collect;
            }
            if (action === 'lose') pose.concern = pay;
            if (action === 'tie') pose.focus = pay;
            pose.look += d * pay;
            pose.dip += .62 * collect + (action === 'win' ? .56 : .25) * pay;
            pose.tilt += (action === 'lose' ? 2 : 3) * pay;
            pose.lean += .065 * collect + .04 * pay;
            break;
        }
    }
    return pose;
}
