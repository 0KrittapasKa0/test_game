import type { ArmPose, DealerPose } from '../utils/dealerAnimation';
import type { DealerVariant } from '../types/game';

type Context = CanvasRenderingContext2D;
const rad = Math.PI / 180;
const railY = 130; // Matches --above-rail in PlayingTable.css.

// The two 160px atlases have different shoulder heights, sleeves and hand outlines.
// Each forearm includes its own elbow, wrist and fingers in a single exposure.
const maleArt = {
    torso: new Path2D('M0 0 H160 V101 H124 Q124 119 120 136 H41 Q41 121 41 101 H0 Z'),
    shoulder: 100,
    left: new Path2D('M5 99 H42 Q40 109 41 121 Q43 137 37 145 C33 149 19 152 14 153 Q9 153 7 143 Z'),
    right: new Path2D('M123 99 H158 V141 Q156 152 148 153 L126 147 Q120 139 122 117 Z'),
    folded: new Path2D('M16 156 Q15 142 27 142 Q32 141 40 146 L60 147 Q66 144 66 141 Q70 138 81 141 Q88 138 92 142 L101 147 L122 145 Q137 136 144 147 Q151 158 139 159 Q120 160 99 158 Q80 160 62 158 Q14 162 16 156'),
    palm: new Path2D('M29 139 Q25 129 36 126 L45 122 Q51 116 38 104 Q34 99 40 100 L57 110 Q66 106 69 109 Q76 105 78 107 Q86 105 83 110 Q75 122 60 129 C52 142 36 161 29 139'),
    draw: new Path2D('M14 141 Q14 131 28 129 L51 119 Q55 108 60 105 Q72 103 81 115 Q82 118 79 119 Q79 123 75 123 Q75 126 70 126 L61 129 L51 132 Q33 160 18 154 Q13 152 14 141'),
    deck: new Path2D('M82 143 L101 132 Q112 127 117 139 L128 143 Q146 136 149 153 Q149 159 136 159 Q120 158 112 153 Q94 160 82 143'),
    elbowY: 143,
    palmY: 138,
};
const femaleArt = {
    torso: new Path2D('M0 0 H160 V103 H118 Q117 119 121 136 H48 Q42 116 43 103 H0 Z'),
    shoulder: 102,
    left: new Path2D('M4 101 H44 Q44 121 38 136 L33 148 L15 154 Q9 153 6 143 Z'),
    right: new Path2D('M117 101 H158 V144 Q155 153 148 153 L128 148 Q118 126 117 101'),
    folded: new Path2D('M15 156 Q17 138 35 145 Q41 148 61 149 Q68 147 67 145 Q72 143 81 144 Q88 140 93 144 L101 149 Q119 148 128 145 Q143 139 148 155 Q149 159 135 159 Q118 160 101 158 Q80 160 62 158 Q15 161 15 156'),
    palm: new Path2D('M31 145 Q30 137 38 134 L49 122 Q51 117 40 105 Q36 99 42 101 L58 112 Q65 108 68 111 Q76 106 79 109 Q86 107 84 112 Q73 126 62 129 C54 144 47 157 38 157 Q32 156 31 145'),
    draw: new Path2D('M15 146 Q15 139 26 136 L52 121 Q56 109 61 108 Q73 107 81 118 Q82 120 78 121 Q77 125 75 125 Q73 128 68 128 L59 129 L52 134 Q32 162 20 159 Q14 159 15 146'),
    deck: new Path2D('M83 143 L102 132 Q113 129 117 140 L128 146 Q146 144 145 154 Q146 159 135 159 Q118 159 111 154 Q97 160 83 143'),
    elbowY: 150,
    palmY: 146,
};
type Anatomy = typeof maleArt;

function sprite(ctx: Context, sheet: HTMLImageElement, frame: number, region: Path2D) {
    ctx.save();
    ctx.clip(region);
    ctx.drawImage(sheet, frame % 4 * 160 + .5, Math.floor(frame / 4) * 160 + .5, 159, 159, .5, .5, 159, 159);
    ctx.restore();
}

// Keep the entire shoulder seam fixed against the waistcoat. The bottom of
// the rolled sleeve follows precisely the same pivot as the forearm.
function sleeve(ctx: Context, sheet: HTMLImageElement, art: Anatomy, arm: ArmPose, left: boolean) {
    const length = 152 - art.shoulder;
    const dx = arm.x - (left ? 27 : 136);
    ctx.save();
    ctx.translate(0, art.shoulder);
    ctx.transform(1, 0, dx / length, (arm.y - art.shoulder) / length, 0, 0);
    ctx.translate(0, -art.shoulder);
    sprite(ctx, sheet, 0, left ? art.left : art.right);
    ctx.restore();
}

function palm(ctx: Context, sheet: HTMLImageElement, art: Anatomy, arm: ArmPose, mirror: boolean) {
    ctx.save();
    ctx.translate(arm.x, arm.y);
    if (mirror) ctx.scale(-1, 1);
    ctx.rotate(((art === maleArt ? 43 : 50) - arm.lift) * rad);
    ctx.scale(arm.reach, 1);
    ctx.translate(-40, -art.palmY);
    sprite(ctx, sheet, 18, art.palm);
    ctx.restore();
}

function forearms(ctx: Context, sheet: HTMLImageElement, back: HTMLImageElement, art: Anatomy, pose: DealerPose) {
    const { near, pack, grip } = pose;
    if (grip === 'rest') {
        // Both forearms and the interlaced hands stay together as one unit.
        ctx.save();
        ctx.translate(0, -5);
        sprite(ctx, sheet, 0, art.folded);
        ctx.restore();
        return;
    }
    if (grip === 'open') {
        palm(ctx, sheet, art, pack, true);
    } else {
        ctx.save();
        ctx.translate(pack.x, pack.y);
        ctx.rotate((pack.lift - 12) * rad);
        ctx.translate(-136, -151);
        sprite(ctx, sheet, 8, art.deck);
        ctx.translate(96, 139);
        ctx.rotate(-.32);
        if (back.naturalWidth) ctx.drawImage(back, -12, -3, 23, 8);
        ctx.restore();
    }
    if (grip === 'open' || grip === 'invite') {
        palm(ctx, sheet, art, near, false);
    } else {
        ctx.save();
        ctx.translate(near.x, near.y);
        ctx.rotate(-near.lift * rad);
        ctx.scale(near.reach, 1);
        ctx.rotate((art === maleArt ? 33 : 37) * rad);
        ctx.translate(-25, -art.elbowY);
        if (pose.packet) {
            ctx.save();
            ctx.translate(84, 121);
            ctx.rotate(-.51);
            ctx.scale(1 / near.reach, 1);
            for (let i = pose.packet - 1; i >= 0; --i) {
                ctx.fillStyle = i % 2 === 0 ? '#fff9e5' : '#c2bba6';
                ctx.fillRect(-10, -13 + i * .9, 20, 27);
            }
            if (back.naturalWidth) ctx.drawImage(back, -10, -13, 20, 27);
            ctx.restore();
        }
        sprite(ctx, sheet, 8, art.draw);
        ctx.restore();
    }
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
    sprite(ctx, sheet, frame, maleArt.torso);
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
    const art = female ? femaleArt : maleArt;
    const body = ctx.getTransform();
    // Clip only the vest in table coordinates. Leaning never tips the rail.
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 220, 14 + railY);
    ctx.clip();
    ctx.setTransform(body);
    sprite(ctx, sheet, 0, art.torso);
    expression(ctx, sheet, pose, female, blink);
    ctx.restore();

    ctx.save();
    ctx.setTransform(body);
    sleeve(ctx, sheet, art, pose.near, true);
    sleeve(ctx, sheet, art, pose.pack, false);
    forearms(ctx, sheet, back, art, pose);
    ctx.restore();
}
