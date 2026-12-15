import { useState, useEffect, useRef, type ReactNode } from 'react';
import { BookOpen, Maximize, Minimize, Volume2, VolumeX, X, ArrowLeft, Copy, Check } from 'lucide-react';
import { CasinoChip, CardPrint, Pip } from './PlayingPieces';
import { loadSettings, saveSettings } from '../utils/storage';
import { SFX } from '../utils/sound';
import { GAME_VERSION } from '../version';

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const dialog = ref.current!;
        dialog.showModal();
        return () => dialog.close();
    }, []);
    return (
        <dialog ref={ref} className="club-dialog" aria-label={title} onCancel={event => { event.preventDefault(); close(); }}
            onClick={e => { if (e.target === ref.current) close(); }}>
            <div className="club-panel">
                <header><h2>{title}</h2><button className="round-key" onClick={close} aria-label="ปิด"><X /></button></header>
                <div className="dialog-body">{children}</div>
            </div>
        </dialog>
    );
}

export function ClubPage({ title, back, extra, children, className = '' }: {
    title: string; back: () => void; extra?: ReactNode; children: ReactNode; className?: string;
}) {
    return (
        <main className={'club-page ' + className}>
            <div className="club-panel">
                <header>
                    <button className="round-key" onClick={back} aria-label="ย้อนกลับ"><ArrowLeft /></button>
                    <h1>{title}</h1>
                    {extra}
                </header>
                {children}
            </div>
        </main>
    );
}

export function RoomCode({ id, className }: { id: string; className?: string }) {
    const [copied, setCopied] = useState(false);
    const [manual, setManual] = useState(false);

    useEffect(() => {
        if (!copied) return;
        const timer = window.setTimeout(() => setCopied(false), 2000);
        return () => window.clearTimeout(timer);
    }, [copied]);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(id);
            setCopied(true);
        } catch {
            setManual(true);
        }
    };

    return <>
        <button className={className} onClick={copy} aria-label={copied ? 'คัดลอกแล้ว' : 'คัดลอกรหัสห้อง'}>
            {id}{copied ? <Check size={16} /> : <Copy size={16} />}
        </button>
        {manual && <Dialog title="รหัสห้อง" close={() => setManual(false)}>
            <p className="mb-3">คัดลอกรหัสนี้แล้วส่งให้เพื่อนเพื่อเข้าร่วมโต๊ะ</p>
            <input autoFocus readOnly className="club-input" aria-label="รหัสห้อง" value={id} onFocus={e => e.target.select()} />
        </Dialog>}
    </>;
}

function SoundKey() {
    const [sound, setSound] = useState(() => loadSettings().soundEnabled);
    const label = sound ? 'ปิดเสียง' : 'เปิดเสียง';
    return <button className="round-key" aria-label={label} title={label} onClick={() => {
        saveSettings({ soundEnabled: !sound });
        setSound(!sound);
        SFX.click();
    }}>{sound ? <Volume2 /> : <VolumeX />}</button>;
}

function ScreenKey() {
    const [full, setFull] = useState(!!document.fullscreenElement);
    useEffect(() => {
        const update = () => setFull(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', update);
        return () => document.removeEventListener('fullscreenchange', update);
    }, []);
    if (!document.fullscreenEnabled) return null;
    const label = full ? 'ออกจากเต็มจอ' : 'เต็มจอ';
    return <button className="round-key" aria-label={label} title={label} onClick={() => {
        const change = full ? document.exitFullscreen() : document.documentElement.requestFullscreen();
        void change.catch(() => setFull(!!document.fullscreenElement));
    }}>{full ? <Minimize /> : <Maximize />}</button>;
}

export function RulesKey() {
    const [open, setOpen] = useState(false);
    return <>
        <button className="rules-key" onClick={() => { SFX.click(); setOpen(true); }}><BookOpen size={20} /> วิธีเล่น</button>
        {open && <Dialog title="วิธีเล่นป๊อกเด้ง" close={() => setOpen(false)}>
            <article className="rules">
                <div className="example-hand">
                    <div><CardPrint rank="8" suit="♥" /></div>
                    <div><CardPrint rank="A" suit="♠" /></div>
                    <strong>ป๊อก 9</strong>
                </div>
                <h3>นับแต้ม</h3>
                <p>A มีค่า 1 แต้ม ไพ่ 2 ถึง 9 นับตามหน้าไพ่ ส่วน 10, J, Q และ K มีค่า 0 รวมแต้มแล้วดูแค่หลักหน่วย เช่น 7 กับ 8 รวมได้ 15 นับเป็น 5 แต้ม</p>
                <h3>เล่นกับเจ้ามือ</h3>
                <p>เลือกชิปแล้วกดยืนยัน เมื่อได้ไพ่สองใบ ถ้ารวมได้ 8 หรือ 9 เรียกว่าป๊อก ถ้ายังไม่ป๊อกและถึงตาคุณ เลือกจั่วอีกใบหรือหยุด จากนั้นเทียบไพ่กับเจ้ามือ</p>
                <h3>ลำดับไพ่จากสูงไปต่ำ</h3>
                <p>ป๊อก 9 › ป๊อก 8 › ตอง › เรียงดอกเดียวกัน › เรียง › เซียน (J, Q, K) › ไพ่แต้มปกติ</p>
                <h3>ตัวคูณชิป</h3>
                <p>ไพ่คู่หรือดอกเดียวกันสองใบได้ 2 เด้ง ไพ่ดอกเดียวกันสามใบ เรียง หรือเซียนได้ 3 เด้ง ส่วนตองและเรียงดอกเดียวกันได้ 5 เด้ง</p>
            </article>
        </Dialog>}
    </>;
}

function OpeningHand() {
    return (
        <div className="opening-hand" aria-hidden="true">
            <div className="hand-scene">
                <div className="loose-chip"><CasinoChip color="#151e26" angle={-15} /></div>
                <div className="paper heart"><CardPrint rank="8" suit="♥" hero /></div>
                <div className="paper ace"><CardPrint rank="A" suit="♠" hero /></div>
                <div className="pile scarlet"><CasinoChip color="#af182d" count={6} angle={-76} /></div>
                <div className="pile ebony"><CasinoChip color="#1a2227" count={4} angle={-13} /></div>
                <div className="pile scarlet-single"><CasinoChip color="#bd202e" angle={18} /></div>
            </div>
        </div>
    );
}

export function TitleScene({ profile, tools, children, form = false }: {
    profile?: ReactNode; tools?: ReactNode; children: ReactNode; form?: boolean;
}) {
    return <main className={'title-scene' + (form ? ' is-form' : '')}>
        <header>
            {profile ?? <div className="maker"><Pip />WINTAPAS</div>}
            <div className="scene-tools"><SoundKey />{tools}<ScreenKey /></div>
        </header>
        <section>
            <OpeningHand />
            <div className="title-content">
                {!form && <div className="wordmark">
                    <div className="suits" aria-hidden="true"><Pip /><Pip suit="♥" /><Pip suit="♦" /><Pip suit="♣" /></div>
                    <h1 aria-label="ป๊อกเด้ง" data-title="ป๊อกเด้ง">ป๊อกเด้ง</h1>
                    <div className="roman-title" aria-hidden="true"><i />POK DENG<i /></div>
                </div>}
                {children}
            </div>
        </section>
        <footer>{GAME_VERSION}</footer>
    </main>;
}
