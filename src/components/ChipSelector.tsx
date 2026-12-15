import { useState, useRef, useCallback } from 'react';
import { RotateCcw, Repeat2 } from 'lucide-react';
import { Dialog } from './Club';
import { SFX, speakPhrase } from '../utils/sound';
import { formatChips, numberToThaiVoice } from '../utils/formatChips';
import { CasinoChip } from './PlayingPieces';
import { chipColor } from '../utils/chipColors';

interface ChipSelectorProps {
    maxBet: number;       // room maxBet (capped at chips) — for normal chip buttons
    minBet?: number;      // mandatory minimum bet (defaults to 0)
    totalChips: number;   // total chips available — for raise slider
    currentBet: number;
    lastBet?: number;
    chipPresets: number[];
    category: string;
    onSelect: (amount: number) => void;
    onConfirm: () => void;
    disabled?: boolean;
}

export default function ChipSelector({
    maxBet, minBet = 0, totalChips, currentBet, lastBet, chipPresets, category,
    onSelect, onConfirm, disabled = false,
}: ChipSelectorProps) {
    const [showRaise, setShowRaise] = useState(false);
    const [raiseAmount, setRaiseAmount] = useState(0);
    const lastSliderTickRef = useRef(0);

    const handleAddChip = useCallback((amount: number) => {
        const newTotal = currentBet + amount;
        if (newTotal <= maxBet) {
            SFX.chipStack();
            speakPhrase(numberToThaiVoice(amount));
            onSelect(newTotal);
        }
    }, [currentBet, maxBet, onSelect]);

    const handleClear = useCallback(() => {
        SFX.click();
        speakPhrase('เรียกคืน');
        onSelect(0);
    }, [onSelect]);

    const handleOpenRaise = useCallback(() => {
        SFX.click();
        speakPhrase('จะเกทับเท่าไหร่ดีคะ');
        // Start slider at current bet or minBet equivalent
        setRaiseAmount(Math.max(currentBet, maxBet > 0 ? maxBet : 0));
        setShowRaise(true);
    }, [currentBet, maxBet]);

    const handleConfirmRaise = useCallback(() => {
        if (raiseAmount === totalChips) {
            SFX.allIn();
            speakPhrase('สู้หมดหน้าตัก!');
        } else {
            SFX.betConfirm();
            speakPhrase(`เกทับ ${numberToThaiVoice(raiseAmount)}`);
        }
        onSelect(raiseAmount);
        setShowRaise(false);
    }, [raiseAmount, totalChips, onSelect]);

    const handleCancelRaise = useCallback(() => {
        SFX.click();
        setShowRaise(false);
    }, []);


    if (disabled) return <div className="table-note">รอผู้เล่นคนอื่นวางชิป</div>;

    return (
        <div className="chip-tray">
            <div className="bet-info">
                <span>เดิมพัน <b>{formatChips(currentBet)}</b></span>
                {currentBet > 0 ? <button onClick={handleClear}><RotateCcw /> คืนชิป</button>
                    : lastBet && lastBet <= totalChips ?
                        <button onClick={() => { SFX.repeatBet(); onSelect(lastBet); }}><Repeat2 /> เท่าเดิม {formatChips(lastBet)}</button>
                        : <small>ขั้นต่ำ {formatChips(minBet)}</small>}
            </div>
            <div className="denominations">
                {chipPresets.map((amount, index) => (
                    <button key={amount} disabled={currentBet + amount > maxBet} onClick={() => handleAddChip(amount)}
                        data-denomination={amount} aria-label={'เพิ่ม ' + formatChips(amount) + ' ชิป'}>
                        <CasinoChip color={chipColor(index, category)} angle={index * 11}>
                            <span style={{ fontSize: formatChips(amount).length > 3 ? '17cqw' : '23cqw' }}>{formatChips(amount)}</span>
                        </CasinoChip>
                    </button>
                ))}
            </div>
            <div className="action-pair">
                <button className="btn-dark" onClick={handleOpenRaise}>เกทับ</button>
                <button className="btn-gold" disabled={currentBet < minBet || currentBet === 0} onClick={onConfirm}>ยืนยันเดิมพัน</button>
            </div>
            {showRaise && <Dialog title="เกทับ" close={handleCancelRaise}>
                <div className="raise-picker">
                    <strong>{formatChips(raiseAmount)} <small>จาก {formatChips(totalChips)} ชิป</small></strong>
                    <input type="range" min={minBet} max={totalChips} step={1} value={raiseAmount} aria-label="จำนวนชิป"
                        onChange={e => {
                            setRaiseAmount(Number(e.target.value));
                            if (Date.now() - lastSliderTickRef.current > 80) {
                                SFX.sliderTick();
                                lastSliderTickRef.current = Date.now();
                            }
                        }} />
                    <div className="choice-line fractions">
                        {[25,50,75,100].map(pct => {
                            const amount = Math.max(minBet, Math.floor(totalChips * pct / 100));
                            return <button key={pct} aria-pressed={raiseAmount === amount} onClick={() => { SFX.click(); setRaiseAmount(amount); }}>
                                {pct === 100 ? 'หมดหน้าตัก' : pct + '%'}
                            </button>;
                        })}
                    </div>
                    <button className="btn-gold" onClick={handleConfirmRaise} disabled={raiseAmount < minBet}>วาง {formatChips(raiseAmount)} ชิป</button>
                </div>
            </Dialog>}
        </div>
    );
}
