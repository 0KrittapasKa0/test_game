import React, { useState, useEffect } from 'react';
import { ClubPage } from '../components/Club';
import { Gift, Calendar, Calculator, Timer, Check } from 'lucide-react';
import { CasinoChip } from '../components/PlayingPieces';
import { useGameStore } from '../store/useGameStore';
import { VALID_REWARD_CODES } from '../types/game';
import { formatChips } from '../utils/formatChips';
import { loadUsedCodes, saveUsedCode, loadDailyState, claimDailyReward, loadMathGameState, saveMathGameState } from '../utils/storage';
import { SFX, speakPhrase } from '../utils/sound';

type ActivityTab = 'daily' | 'math' | 'code';

export default function ActivitiesScreen() {
    const { setScreen, addChips } = useGameStore();
    const [activeTab, setActiveTab] = useState<ActivityTab>('daily');

    const menuItems = [
        { id: 'daily', label: 'รายวัน', icon: <Calendar size={20} /> },
        { id: 'math', label: 'คณิตคิดไว', icon: <Calculator size={20} /> },
        { id: 'code', label: 'กรอกโค้ด', icon: <Gift size={20} /> },
    ] as const;

    return (
        <ClubPage title="กิจกรรมรับชิป" back={() => { SFX.click(); setScreen('MENU'); }}>
            <nav className="club-tabs">
                {menuItems.map(item => <button key={item.id} aria-pressed={activeTab === item.id}
                    onClick={() => { setActiveTab(item.id); SFX.click(); speakPhrase(item.label); }}>
                    {item.icon}{item.label}
                </button>)}
            </nav>
            <div className="club-body" key={activeTab}>
                {activeTab === 'daily' && <DailyLoginView addChips={addChips} />}
                {activeTab === 'math' && <MathGameView addChips={addChips} />}
                {activeTab === 'code' && <RedeemCodeView addChips={addChips} />}
            </div>
        </ClubPage>
    );
}

function DailyLoginView({ addChips }: { addChips: (amount: number) => void }) {
    const [state, setState] = useState(loadDailyState);
    const claimed = state.lastClaimDate === new Date().toISOString().split('T')[0];
    const handleClaim = () => {
        const result = claimDailyReward();
        if (result.success) {
            SFX.win();
            SFX.chipCollect();
            addChips(result.reward);
            setState(loadDailyState());
        }
    };

    return <div className="daily">
        <div className="rewards">
            {state.rewards.map((amount, index) =>
                <div key={index} data-ready={index === state.currentDay && !claimed}>
                    <small>วันที่ {index + 1}</small>
                    {index < state.currentDay ? <Check /> :
                        <span><CasinoChip color={index === 6 ? '#b01733' : '#14232e'} count={index + 1} /></span>}
                    <b>{formatChips(amount)}</b>
                </div>
            )}
        </div>
        <button className="btn-gold" disabled={claimed} onClick={handleClaim}>
            {claimed ? 'รับชิปวันนี้แล้ว' : 'รับ ' + formatChips(state.rewards[state.currentDay]) + ' ชิป'}
        </button>
        {claimed && <p>กลับมารับชิปอีกครั้งพรุ่งนี้</p>}
    </div>;
}

function MathGameView({ addChips }: { addChips: (amount: number) => void }) {
    const [mathQuestion, setMathQuestion] = useState<{ a: number; b: number; op: '+' | '-' } | null>(null);
    const [mathAnswer, setMathAnswer] = useState('');
    const [message, setMessage] = useState('');
    const [messageType, setMessageType] = useState<'success' | 'error' | ''>('');
    const [winStreak, setWinStreak] = useState(0);
    const [timeLeft, setTimeLeft] = useState(15);
    const [isActive, setIsActive] = useState(false);
    const [nextFreePlay, setNextFreePlay] = useState(() => loadMathGameState().nextFreePlayTime);
    const [cooldownString, setCooldownString] = useState('');

    useEffect(() => {
        if (isActive) return;

        const checkCooldown = () => {
            const now = Date.now();
            if (nextFreePlay > now) {
                const diff = Math.ceil((nextFreePlay - now) / 1000);
                const m = Math.floor(diff / 60);
                const s = diff % 60;
                setCooldownString(`${m}:${s.toString().padStart(2, '0')}`);
            } else {
                setCooldownString('');
            }
        };

        checkCooldown();
        const interval = setInterval(checkCooldown, 1000);
        return () => clearInterval(interval);
    }, [nextFreePlay, isActive]);

    const startGame = () => {
        SFX.click();
        setWinStreak(0);
        setIsActive(true);
        generateQuestion();
    };

    const generateQuestion = () => {
        const op = Math.random() > 0.5 ? '+' : '-';
        let a = Math.floor(Math.random() * 99) + 1;
        let b = Math.floor(Math.random() * 99) + 1;
        if (op === '-' && a < b) [a, b] = [b, a];
        setMathQuestion({ a, b, op });
        setMathAnswer('');
        setMessage('');
        setMessageType('');
        setTimeLeft(15);
    };

    const handleGameOver = (msg: string) => {
        SFX.error();
        setMessage(msg);
        setMessageType('error');
        setIsActive(false);
        setMathQuestion(null);

        const cooldown = Date.now() + 3 * 60 * 1000;
        setNextFreePlay(cooldown);
        saveMathGameState({ nextFreePlayTime: cooldown });
    };

    useEffect(() => {
        if (!isActive) return;
        if (messageType === 'success') {
            const timer = window.setTimeout(generateQuestion, 1000);
            return () => window.clearTimeout(timer);
        }
        const timer = window.setTimeout(() => {
            if (timeLeft <= 1) handleGameOver('หมดเวลา');
            else setTimeLeft(timeLeft - 1);
        }, 1000);
        return () => window.clearTimeout(timer);
    }, [isActive, timeLeft, messageType]);

    const handleSubmit = (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!mathQuestion || !mathAnswer || messageType === 'success') return;
        const correct = mathQuestion.op === '+' ? mathQuestion.a + mathQuestion.b : mathQuestion.a - mathQuestion.b;

        if (Number(mathAnswer) === correct) {
            SFX.win();
            setTimeout(() => SFX.chipCollect(), 500); // เล่นเสียงชิปตามหลังเสียงชนะเล็กน้อย
            const reward = 500 + (winStreak * 500);
            addChips(reward);
            setMessage(`ถูกต้อง! +${formatChips(reward)}`);
            setMessageType('success');
            setWinStreak(p => p + 1);

        } else {
            handleGameOver('ตอบผิด! จบเกม');
        }
    };


    if (!isActive) return (
        <div className="panel-stack">
            <h3><Calculator /> คณิตคิดไว</h3>
            {cooldownString ? <><p>{message}</p><strong>เล่นได้อีกครั้งใน {cooldownString}</strong></> : <>
                <p>ตอบให้ทันใน 15 วินาที เริ่มที่ 500 ชิป ตอบถูกติดกันจะได้เพิ่มขึ้นข้อละ 500 ชิป</p>
                <button className="btn-gold" onClick={startGame}>เริ่มเล่น</button>
            </>}
        </div>
    );

    return <form className="panel-stack" onSubmit={handleSubmit}>
        <div className="flex items-center justify-between">
            <b>ตอบถูก {winStreak} ข้อ</b><span className="flex gap-2"><Timer size={18} /> {timeLeft} วินาที</span>
        </div>
        <progress className="w-full accent-amber-300" max={15} value={timeLeft} />
        {mathQuestion && <b className="text-center text-4xl">{mathQuestion.a} {mathQuestion.op} {mathQuestion.b} = ?</b>}
        <input className="club-input" type="number" autoFocus aria-label="คำตอบ" placeholder="คำตอบ" value={mathAnswer}
            readOnly={messageType === 'success'} onChange={e => setMathAnswer(e.target.value)} />
        <button className="btn-gold" disabled={!mathAnswer || messageType === 'success'}>ตอบ</button>
        <p role="status">{message}</p>
    </form>;
}

function RedeemCodeView({ addChips }: { addChips: (amount: number) => void }) {
    const [code, setCode] = useState('');
    const [message, setMessage] = useState('');
    const [messageType, setMessageType] = useState<'success' | 'error' | ''>('');

    const handleRedeem = () => {
        const trimmed = code.trim();
        if (!trimmed) return;

        // เช็คโค้ดพิเศษสำหรับเพิ่มชิปไม่จำกัดจำนวนครั้งและไม่เก็บประวัติ (เช่น pd_10000000)
        const specialMatch = trimmed.match(/^pd_(\d+)$/i);
        if (specialMatch) {
            const amount = parseInt(specialMatch[1], 10);
            if (amount > 0) {
                SFX.win();
                setTimeout(() => SFX.chipCollect(), 500);
                addChips(amount);
                setMessage(`สำเร็จ! ได้รับ ${formatChips(amount)}`);
                setMessageType('success');
                setCode('');
                return;
            }
        }

        const usedCodes = loadUsedCodes();
        if (usedCodes.includes(trimmed)) {
            SFX.error();
            setMessage('โค้ดนี้ถูกใช้งานไปแล้ว');
            setMessageType('error');
            return;
        }
        const reward = VALID_REWARD_CODES.find(r => r.code === trimmed);
        if (!reward) {
            SFX.error();
            setMessage('โค้ดไม่ถูกต้อง');
            setMessageType('error');
            return;
        }

        SFX.win();
        setTimeout(() => SFX.chipCollect(), 500); // เล่นเสียงชิป
        saveUsedCode(trimmed);
        addChips(reward.chips);
        setMessage(`สำเร็จ! ได้รับ ${formatChips(reward.chips)}`);
        setMessageType('success');
        setCode('');
    };

    return <form className="panel-stack" onSubmit={e => { e.preventDefault(); handleRedeem(); }}>
        <h3><Gift /> แลกโค้ดกิจกรรม</h3>
        <input className="club-input" value={code} aria-label="โค้ดกิจกรรม" placeholder="ใส่โค้ดกิจกรรม"
            onChange={e => { setCode(e.target.value); setMessage(''); }} />
        <button className="btn-gold" disabled={!code.trim()}>รับรางวัล</button>
        <p role="status" className={messageType === 'error' ? 'text-red-300' : 'text-emerald-200'}>{message}</p>
    </form>;
}
