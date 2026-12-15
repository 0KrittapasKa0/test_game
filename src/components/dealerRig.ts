import type { DealerPose, Wrist } from '../utils/dealerAnimation';
import type { DealerVariant } from '../types/game';

type Context = CanvasRenderingContext2D;
const rad = Math.PI / 180;

// Cutouts are in local coordinates of the supplied 160 × 160 poses.
// Keep the photographed hands and expressions separate from the moving joints.
const portrait = new Path2D('M38 0 H126 V84 L116 137 H47 L38 84 Z');
const waist = new Path2D('M48 133 H116 L115 160 H48 Z');
const leftSleeve = new Path2D('M4 76 L36 76 Q49 101 41 133 Q30 146 9 133 Z');
const rightSleeve = new Path2D('M125 75 H158 L153 133 Q140 146 123 133 Q116 110 125 75');
const palm = new Path2D('M48 119 Q46 112 38 104 Q34 97 41 100 L57 108 Q62 104 66 107 Q71 103 74 107 Q81 103 84 109 L69 122 Q61 128 55 128 Q47 127 48 119');
const pinch = new Path2D('M50 121 Q55 115 60 106 Q72 104 80 114 Q82 118 77 118 Q79 122 75 122 Q76 126 70 126 Q67 130 61 128 Q48 132 50 121');
const packHand = new Path2D('M118 141 Q113 130 103 131 L84 140 Q82 146 89 151 Q98 159 110 154 Q124 153 118 141');
const folded = new Path2D('M58 147 L64 147 Q66 136 81 141 Q90 136 101 147 H105 V160 H58 Z');
const femaleFolded = new Path2D('M59 150 L65 149 Q69 143 81 144 Q89 141 102 150 H105 V160 H59 Z');

function sprite(ctx: Context, sheet: HTMLImageElement, frame: number, region: Path2D) {
    ctx.save();
    ctx.clip(region);
    ctx.drawImage(sheet, frame % 4 * 160 + .5, Math.floor(frame / 4) * 160 + .5, 159, 159, .5, .5, 159, 159);
    ctx.restore();
}

// Solve a two-link arm in camera space. The elbow pole points down and out,
// so a wrist reaching toward the viewer shortens the projected forearm.
function elbowAt(sx: number, sy: number, side: number, w: Wrist) {
    const dx = w.x - sx;
    const dy = w.y - sy;
    const distance = Math.hypot(dx, dy, w.z);
    const ax = dx / distance, ay = dy / distance, az = w.z / distance;
    const poleX = side * .46;
    const dot = ax * poleX + ay - az * .35;
    const px = poleX - ax * dot, py = 1 - ay * dot, pz = -.35 - az * dot;
    const along = (distance ** 2 + 55 ** 2 - 51 ** 2) / (2 * distance);
    const offset = Math.sqrt(Math.max(0, 55 ** 2 - along ** 2)) / Math.hypot(px, py, pz);
    return { x: sx + ax * along + px * offset, y: sy + ay * along + py * offset };
}

function arm(ctx: Context, sheet: HTMLImageElement, side: number, w: Wrist, female: boolean) {
    const sx = side === -1 ? 32 : 132;
    const sy = 93;
    const elbow = elbowAt(sx, sy, side, w);
    const angle = Math.atan2(sx - elbow.x, elbow.y - sy);
    const length = Math.hypot(elbow.x - sx, elbow.y - sy);
    // Sleeve pivots about the shoulder. The rolled cuff stays over the elbow.
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.min(.41, Math.max(-.41, angle + side * .135)));
    ctx.scale(1, length / 48);
    ctx.translate(-sx, -sy);
    sprite(ctx, sheet, 0, side === -1 ? leftSleeve : rightSleeve);
    ctx.restore();

    // Vary the diameter along the sleeve. Pleats gather behind a starched French cuff.
    const r = female ? 12.6 : 14.4;
    const reach = Math.hypot(w.x - elbow.x, w.y - elbow.y);
    const cuff = Math.min(13.5, reach * .36);
    const seam = reach - cuff;
    const width = r * (.74 + w.z / 480);
    ctx.save();
    ctx.translate(elbow.x, elbow.y);
    ctx.rotate(Math.atan2(w.y - elbow.y, w.x - elbow.x));
    ctx.scale(1, -side);
    const fabric = ctx.createLinearGradient(0, -r, 0, r);
    fabric.addColorStop(0, '#fcf6ed');
    fabric.addColorStop(.25, '#f6efeb');
    fabric.addColorStop(.57, '#e3dad8');
    fabric.addColorStop(.88, '#c5b7b5');
    fabric.addColorStop(1, '#908687');
    ctx.fillStyle = fabric;
    ctx.beginPath();
    ctx.moveTo(0, r);
    ctx.bezierCurveTo(-r * 1.3, r, -r * 1.26, -r, r * .15, -r);
    ctx.quadraticCurveTo(seam * .62, -r * 1.12, seam + 2, -width + .3);
    ctx.lineTo(seam + 3, width);
    ctx.bezierCurveTo(seam * .67, r, seam * .34, r * 1.13, 0, r);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = .44;
    ctx.drawImage(sheet, 20, 95, 18, 42, -r, -r, reach + r, r * 2);
    ctx.restore();
    ctx.fillStyle = '#73505133';
    ctx.beginPath();
    ctx.moveTo(seam, width);
    ctx.quadraticCurveTo(seam * .6, -.4 * width, .1 * seam, -.6 * width);
    ctx.quadraticCurveTo(.65 * seam, -.7 * width, seam + 2, .36 * width);
    ctx.fill();
    ctx.fillStyle = '#fffcf7af';
    ctx.beginPath();
    ctx.moveTo(seam * .54, width);
    ctx.quadraticCurveTo(seam * .6, .3 * width, seam * .08, -.15 * width);
    ctx.quadraticCurveTo(seam * .72, .08 * width, seam * .73, .96 * width);
    ctx.fill();
    ctx.fillStyle = fabric;
    ctx.strokeStyle = '#8b737257';
    ctx.lineWidth = .8;
    ctx.beginPath();
    ctx.roundRect(seam, -width, cuff + 1, width * 2, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#34362c';
    ctx.strokeStyle = '#d7af59';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(seam + cuff * .37, width * .24, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

function hand(ctx: Context, w: Wrist, mirror = false) {
    const scale = .89 + w.z / 460;
    ctx.translate(w.x, w.y);
    ctx.rotate(w.angle * rad);
    ctx.scale(mirror ? -scale : scale, scale);
}

// A packet has thickness when cut from the deck. Only a single card leaves the hand.
function packet(ctx: Context, back: HTMLImageElement, count: number) {
    ctx.save();
    ctx.translate(25, 7);
    ctx.rotate(-.51);
    for (let i = count - 1; i >= 0; --i) {
        ctx.fillStyle = i % 2 === 0 ? '#fff9e5' : '#c2bba6';
        ctx.fillRect(-10, -13 + i * .9, 20, 27);
    }
    if (back.naturalWidth) ctx.drawImage(back, -10, -13, 20, 27);
    ctx.restore();
}

function hands(ctx: Context, sheet: HTMLImageElement, back: HTMLImageElement, pose: DealerPose, female: boolean) {
    const { near, pack, grip } = pose;
    if (grip === 'rest') {
        ctx.save();
        ctx.translate((near.x + pack.x) * .5 - 82, (near.y + pack.y) * .5 - 149);
        sprite(ctx, sheet, 0, female ? femaleFolded : folded);
        ctx.restore();
        return;
    }
    ctx.save();
    if (grip === 'open') {
        hand(ctx, pack, true);
        ctx.translate(-52, -121);
        sprite(ctx, sheet, 18, palm);
    } else {
        hand(ctx, pack);
        ctx.translate(-116, -144);
        sprite(ctx, sheet, 8, packHand);
        ctx.translate(96, 139);
        ctx.rotate(-.32);
        if (back.naturalWidth) ctx.drawImage(back, -12, -3, 23, 8);
    }
    ctx.restore();

    ctx.save();
    hand(ctx, near);
    if (grip === 'open' || grip === 'invite') {
        ctx.translate(-52, -121);
        sprite(ctx, sheet, 18, palm);
    } else {
        if (pose.packet) packet(ctx, back, pose.packet);
        ctx.translate(-51, -121);
        sprite(ctx, sheet, 8, pinch);
    }
    ctx.restore();
}

// Build the small expression layers once per loaded sheet. Feathering keeps
// differences in lighting between exposures away from the jaw and the cheeks.
function feature(
    sheet: HTMLImageElement, frame: number, x: number, y: number,
    rx: number, ry: number, degrees = 0,
) {
    const layer = document.createElement('canvas');
    layer.width = rx * 4;
    layer.height = ry * 4;
    const ctx = layer.getContext('2d')!;
    ctx.scale(2, 2);
    ctx.translate(rx, ry);
    ctx.save();
    ctx.rotate(degrees * rad);
    ctx.translate(-x, -y);
    sprite(ctx, sheet, frame, portrait);
    ctx.restore();
    ctx.scale(rx, ry);
    const mask = ctx.createRadialGradient(0, 0, .48, 0, 0, 1);
    mask.addColorStop(0, '#fff');
    mask.addColorStop(1, '#fff0');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = mask;
    ctx.fillRect(-1, -1, 2, 2);
    return layer;
}

function expressionLayers(sheet: HTMLImageElement, female: boolean) {
    const left = female ? [73, 48.5] : [77.5, 41.5];
    const right = female ? [91.5, 49] : [94, 43];
    const mouth = female ? [81.5, 66.5] : [84, 60];
    return {
        eyes: [left, right].map(([x, y]) => ({ x, y, image: feature(sheet, 2, x, y, 10, 6) })),
        mouth,
        focused: feature(sheet, 18, 85, female ? 65.5 : 60, 13.5, 7, female ? 8 : 12),
        concerned: feature(sheet, 20, female ? 84 : 83, female ? 66.5 : 61, 13.5, 7, female ? 16 : 17),
    };
}

const expressions = new WeakMap<HTMLImageElement, ReturnType<typeof expressionLayers>>();

function expression(ctx: Context, sheet: HTMLImageElement, pose: DealerPose, female: boolean, blink: number) {
    const gaze = Math.min(1, Math.max(0, (pose.dip - .54) / .21));
    const lids = Math.max(blink, gaze * gaze * (3 - 2 * gaze));
    if (lids < .001 && pose.focus < .001 && pose.concern < .001) return;
    let layers = expressions.get(sheet);
    if (!layers) {
        layers = expressionLayers(sheet, female);
        expressions.set(sheet, layers);
    }
    ctx.save();
    if (lids > .001) {
        ctx.globalAlpha = lids;
        for (const { x, y, image } of layers.eyes) ctx.drawImage(image, x - 10, y - 6, 20, 12);
    }
    const [x, y] = layers.mouth;
    if (pose.focus > .001) {
        ctx.globalAlpha = pose.focus * .78;
        ctx.drawImage(layers.focused, x - 13.5, y - 7, 27, 14);
    }
    if (pose.concern > .001) {
        ctx.globalAlpha = pose.concern * .84;
        ctx.drawImage(layers.concerned, x - 13.5, y - 7, 27, 14);
    }
    ctx.restore();
}

export function paintDealer(
    ctx: Context, sheet: HTMLImageElement, back: HTMLImageElement, variant: DealerVariant,
    pose: DealerPose, blink: number,
) {
    const female = variant === 'female';
    // Allow hands to reach outside the portrait without clipping the wrists.
    ctx.setTransform(ctx.canvas.width / 220, 0, 0, ctx.canvas.height / 198, 0, 0);
    ctx.clearRect(0, 0, 220, 198);
    ctx.save();
    ctx.translate(30, 14);
    // Pivot at the waist so the head, collar and shoulders travel together.
    const inclination = Math.max(-3, Math.min(3, pose.tilt * .33 + pose.look * 1.2));
    ctx.translate(82 + pose.look * 1.6, 151);
    ctx.rotate(inclination * rad);
    ctx.scale(1 + pose.lean * .56, 1 - pose.lean * .32 - pose.dip * .032);
    ctx.translate(-82, -151);
    ctx.fillStyle = '#06271f';
    ctx.beginPath();
    ctx.roundRect(45, 89, 74, 71, 5);
    ctx.fill();
    sprite(ctx, sheet, 19, waist);
    sprite(ctx, sheet, 0, portrait);
    expression(ctx, sheet, pose, female, blink);
    arm(ctx, sheet, -1, pose.near, female);
    arm(ctx, sheet, 1, pose.pack, female);
    hands(ctx, sheet, back, pose, female);
    ctx.restore();
}
