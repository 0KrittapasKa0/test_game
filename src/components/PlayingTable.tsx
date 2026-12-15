import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { ArrowLeft, Crown, Hand, Plus, Smile } from 'lucide-react';
import type { GameConfig, GamePhase, Player } from '../types/game';
import { getDealerAction } from '../utils/dealerAnimation';
import { evaluateHand } from '../utils/deck';
import { formatChips, numberToThaiVoice } from '../utils/formatChips';
import { SFX, speakPhrase } from '../utils/sound';
import { Dialog } from './Club';
import { ChipIcon } from './ChipIcon';
import { TableArtwork } from './GameScene';
import Card from './Card';
import DealingDeck from './DealingDeck';
import ChipStack from './ChipStack';
import ChipSelector from './ChipSelector';
import RoundChipSettlement from './RoundChipSettlement';
import DealerCharacter from './DealerCharacter';
import FloatingEmoji, { type FloatingEmojiEvent } from './FloatingEmoji';
import './PlayingTable.css';

type GameStage = GamePhase | 'WAITING';

interface TableProps {
    players: Player[];
    local?: Player;
    active?: Player;
    config: GameConfig;
    phase: GameStage;
    reveal: boolean;
    spectator: boolean;
    confirmed: boolean;
    canDeal: boolean;
    myTurn: boolean;
    emojiEvents: FloatingEmojiEvent[];
    onBet: (amount: number) => void;
    onConfirm: () => void;
    onDraw: () => void;
    onStay: () => void;
    onExit: () => void;
    onReact: () => void;
    roomLabel: ReactNode;
    waiting?: ReactNode;
}

type Seat = { x: number; y: number; edge: 'north' | 'south' | 'west' | 'east' };

// Always keep the local hand at the near rail, even when it's the dealer's turn.
function seats(players: Player[], local?: Player): Seat[] {
    const far = players.find(p => p.isDealer && p !== local) ?? players.find(p => p !== local);
    const near = local ?? players.find(p => p !== far);
    const sides = players.filter(p => p !== far && p !== near);
    return players.map(player => {
        if (player === near) return { x: 50, y: 94, edge: 'south' };
        if (player === far) return { x: 50, y: 6, edge: 'north' };
        const i = sides.indexOf(player);
        const count = i % 2 ? Math.floor(sides.length / 2) : Math.ceil(sides.length / 2);
        const spacing = count >= 3 ? 59 / (count - 1) : 46;
        const y = (count >= 3 ? 46 : 50) + (Math.floor(i / 2) - (count - 1) / 2) * spacing;
        return i % 2 ? { x: 98, y, edge: 'east' } : { x: 2, y, edge: 'west' };
    });
}

const compact = window.matchMedia('(max-width: 1150px), (max-height: 560px)');
function watchCompact(update: () => void) {
    compact.addEventListener('change', update);
    return () => compact.removeEventListener('change', update);
}

// Use the same coordinates when collecting the last bets and paying the winners.
function wagerPosition(seat: Seat, betting: boolean, narrow: boolean) {
    if (seat.x === 50) return { x: 50, y: seat.y < 50 ? (betting ? 21 : 35) : (betting ? 76 : 63) };
    // A single side hand sits level with that seat's chips. Leave space for its third card.
    const reach = seat.y === 50 ? .215 : .28;
    const distance = narrow ? (betting ? .57 : reach) : .53;
    return {
        x: 50 + (seat.x - 50) * distance,
        y: 50 + (seat.y - 50) * .72,
    };
}

function Portrait({ player }: { player: Player }) {
    const [failedUrl, setFailedUrl] = useState<string>();
    return <span className="seat-portrait" style={{ backgroundColor: player.avatarColor }}>
        {player.avatarUrl && failedUrl !== player.avatarUrl ?
            <img src={player.avatarUrl} alt="" onError={() => setFailedUrl(player.avatarUrl)} />
            : player.name.charAt(0).toUpperCase()}
    </span>;
}

export function LeaveDialog({ cost, close, leave }: { cost: number; close: () => void; leave: () => void }) {
    return <Dialog title="ออกจากโต๊ะไหม" close={close}>
        {cost > 0 && <p className="mb-5">ถ้าออกตอนนี้จะเสีย <strong className="text-amber-200">{formatChips(cost)} ชิป</strong></p>}
        <div className="action-pair">
            <button className="btn-dark" onClick={leave}>ออกจากโต๊ะ</button>
            <button className="btn-gold" onClick={close}>อยู่ต่อ</button>
        </div>
    </Dialog>;
}

export default function PlayingTable({
    players, local, active, config, phase, reveal, spectator, confirmed, canDeal, myTurn,
    emojiEvents, onBet, onConfirm, onDraw, onStay, onExit, onReact, roomLabel, waiting,
}: TableProps) {
    const { room, dealerVariant } = config;
    const self = spectator ? undefined : local;
    const positions = seats(players, self);
    const totalCards = players.reduce((n,p) => n + p.cards.length, 0);
    const pot = players.reduce((n,p) => n + p.bet, 0);
    const ended = phase === 'ROUND_END';
    const dealing = phase === 'DEALING';
    const betting = phase === 'BETTING';
    const narrow = useSyncExternalStore(watchCompact, () => compact.matches);
    const wagers = positions.map(pos => wagerPosition(pos, betting, narrow));
    const profit = self?.roundProfit ?? 0;
    const isChoosing = phase === 'PLAYER_ACTION' || phase === 'AI_ACTION';
    const house = players.find(p => p.isDealer && !p.isHuman);
    const target = ended ? players.find(p => p.result === 'win' && p !== house) : active;
    const targetSeat = target && positions[players.indexOf(target)];
    const direction = betting && pot
        ? players.reduce((sum, p, i) => sum + p.bet * (positions[i].x - 50), 0) / (48 * pot)
        : targetSeat ? (targetSeat.x - 50) / 48 : 0;
    const chipProps = { chipPresets: room.chipPresets, category: room.category };

    return (
        <main className="play-room" data-phase={phase}>
            <header>
                <button className="round-key" aria-label="ออกจากโต๊ะ" title="ออกจากโต๊ะ" onClick={onExit}><ArrowLeft /></button>
                <div className="room-sign">
                    <strong>{room.name}</strong>
                    <small>{formatChips(room.minBet)} – {formatChips(room.maxBet)}</small>
                </div>
                <div className="round-id">{roomLabel}</div>
                {local && <button className="balance" onClick={() => { SFX.click(); speakPhrase(numberToThaiVoice(local.chips) + ' ชิป'); }}>
                    <ChipIcon /> {formatChips(local.chips, true)}
                </button>}
                {self && <button className="round-key" onClick={onReact} aria-label="ส่งอีโมจิ"><Smile /></button>}
            </header>
            <div className="table-space">
                <div className="play-table" data-crowded={players.length > 4} data-heads-up={players.length === 2} data-card-table>
                    <TableArtwork category={room.category} />
                    {phase === 'WAITING' ? <div className="table-center">{waiting}</div> :
                        betting && <div className="table-center pot" key={pot}>
                            <small>ชิปบนโต๊ะ</small><strong><ChipIcon /> {formatChips(pot)}</strong>
                        </div>}
                    {ended ? <RoundChipSettlement activePlayers={players} seatPositions={positions} chipPositions={wagers} {...chipProps} />
                        : players.map((p, i) => {
                            if (!p.bet || p.isDealer) return null;
                            const { x, y } = wagers[i];
                            return <div key={p.id} className="bet-stack" style={{ left: x + '%', top: y + '%' }}>
                                <ChipStack amount={p.bet} fromSeat={positions[i]} local={p === self} {...chipProps} />
                            </div>;
                        })}
                    {!house && <DealingDeck dealing={dealing || isChoosing} />}
                    {players.map((player, i) => {
                        const { x, y, edge } = positions[i];
                        const mine = self === player;
                        const visible = mine || reveal || player.hasPok || ended;
                        const atHead = player === house;
                        const acting = active === player && !betting && !dealing && !ended;
                        return (
                            <div key={player.id} className={'seat ' + edge + (mine ? ' mine' : '') + (atHead ? ' house' : '')} data-active={acting}
                                style={{ left: x + '%', top: atHead ? 0 : y + '%' }}>
                                <div className="seat-person">
                                    {atHead ? (
                                        <DealerCharacter action={getDealerAction(phase, totalCards, pot, player, active)}
                                            direction={direction} cue={betting ? pot : totalCards} variant={dealerVariant} />
                                    ) : <Portrait player={player} />}
                                    <div className="nameplate">
                                        <b>{player.isDealer && <Crown size={13} />}<span>{atHead ? 'เจ้ามือ' : player.name}</span></b>
                                        {!mine && <small>{formatChips(player.chips)}</small>}
                                    </div>
                                    {!atHead && <div className="absolute inset-0 z-30"><FloatingEmoji events={emojiEvents} playerId={player.id} /></div>}
                                </div>
                                {player.cards.length > 0 && (
                                    <div className="hand" data-count={player.cards.length}>
                                        {player.cards.map((card, index) => (
                                            <Card key={card.id} card={card} small={!mine} dealFromDeck={dealing || (isChoosing && index === 2)}
                                                faceDown={!visible} delay={index * .075} />
                                        ))}
                                        {visible && player.cards.length >= 2 &&
                                            <span key={player.cards.length} className="hand-score" data-pok={player.hasPok}>
                                                {evaluateHand(player.cards).name}
                                            </span>}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
            <footer>
                {spectator ? <div className="table-note">กำลังดูเกม</div> : self && (
                    betting ? self.isDealer ?
                        <button className="btn-gold deal-key" onClick={onConfirm} disabled={!canDeal || confirmed}>
                            <Crown size={18} />{confirmed ? 'รอแจกไพ่' : canDeal ? 'แจกไพ่' : 'รอผู้เล่นวางชิป'}
                        </button>
                        : <ChipSelector {...chipProps} maxBet={Math.min(self.chips + self.bet, room.maxBet)}
                            minBet={room.minBet} totalChips={self.chips + self.bet} currentBet={self.bet}
                            lastBet={self.lastBet} onSelect={onBet} onConfirm={onConfirm} disabled={confirmed} />
                        : myTurn ? <div className="action-pair turn-actions">
                            <button className="btn-dark" onClick={() => { speakPhrase('หยุด'); onStay(); }}><Hand size={19} /> หยุด</button>
                            <button className="btn-gold" onClick={() => { speakPhrase('จั่ว'); onDraw(); }}><Plus size={22} /> จั่วไพ่</button>
                        </div>
                        : ended ? <div role="status" data-result={self.result} className="table-note result-note">
                            {profit === 0 ? 'เสมอ' : (profit > 0 ? 'ได้ ' : 'เสีย ') + formatChips(Math.abs(profit)) + ' ชิป'}
                        </div>
                        : phase !== 'WAITING' && <div className="table-note" role="status">
                            {dealing ? totalCards ? 'กำลังแจกไพ่' : 'กำลังสับไพ่' :
                                phase === 'SHOWDOWN' ? 'เปิดไพ่' : active === self && self.hasActed ? 'รอเปิดไพ่' :
                                    active && !active.isDealer ? 'ตาของ ' + active.name : 'ตาเจ้ามือ'}
                        </div>
                )}
            </footer>
        </main>
    );
}
