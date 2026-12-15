import { useState, useMemo, useRef } from 'react';
import { ClubPage } from '../components/Club';
import { UserPen, TrendingUp, Check } from 'lucide-react';
import { ChipIcon } from '../components/ChipIcon';
import { useGameStore } from '../store/useGameStore';
import { loadProfile, saveProfile, loadStats } from '../utils/storage';
import { SFX } from '../utils/sound';
import { formatChips } from '../utils/formatChips';

/* ─── Donut Chart ─── */
function DonutChart({ wins, losses, draws }: { wins: number; losses: number; draws: number }) {
    const total = wins + losses + draws;
    if (total === 0) {
        return (
            <div className="flex items-center justify-center w-28 h-28 rounded-full border-4 border-white/5 bg-black/40">
                <span className="text-white/65 text-[10px] tracking-widest uppercase">ไม่มีข้อมูล</span>
            </div>
        );
    }

    const radius = 45;
    const cx = 55;
    const cy = 55;
    const circumference = 2 * Math.PI * radius;

    const winPct = wins / total;
    const losePct = losses / total;
    const drawPct = draws / total;

    const winLen = circumference * winPct;
    const loseLen = circumference * losePct;
    const drawLen = circumference * drawPct;

    const winOffset = 0;
    const loseOffset = -winLen;
    const drawOffset = -(winLen + loseLen);

    return (
        <div className="relative">
            <svg width="110" height="110" viewBox="0 0 110 110">
                <circle cx={cx} cy={cy} r={radius} fill="none" strokeWidth="12" stroke="rgba(255,255,255,0.05)" />
                <circle
                    cx={cx} cy={cy} r={radius}
                    fill="none" strokeWidth="12"
                    stroke="#4b5563"
                    strokeDasharray={`${drawLen} ${circumference - drawLen}`}
                    strokeDashoffset={drawOffset}
                    transform={`rotate(-90 ${cx} ${cy})`}
                />
                <circle
                    cx={cx} cy={cy} r={radius}
                    fill="none" strokeWidth="12"
                    stroke="#ef4444"
                    strokeDasharray={`${loseLen} ${circumference - loseLen}`}
                    strokeDashoffset={loseOffset}
                    transform={`rotate(-90 ${cx} ${cy})`}
                />
                <circle
                    cx={cx} cy={cy} r={radius}
                    fill="none" strokeWidth="12"
                    stroke="#e8c584"
                    strokeDasharray={`${winLen} ${circumference - winLen}`}
                    strokeDashoffset={winOffset}
                    transform={`rotate(-90 ${cx} ${cy})`}
                    strokeLinecap="round"
                />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-white text-xl font-bold">{Math.round(winPct * 100)}%</span>
                <span className="text-white/75 text-xs uppercase tracking-widest font-semibold">ชนะ</span>
            </div>
        </div>
    );
}

/* ─── Line Chart (SVG) ─── */
function ChipHistoryChart({ data }: { data: number[] }) {
    if (data.length < 2) {
        return (
            <div className="flex items-center justify-center h-28 rounded-2xl bg-black/40 border border-white/5 mt-4">
                <span className="text-white/65 text-xs text-center px-4 tracking-wider">เล่นให้ครบ 2 ตาเพื่อดูประวัติชิป</span>
            </div>
        );
    }

    const width = 300;
    const height = 90;
    const padding = { top: 10, bottom: 10, left: 5, right: 5 };
    const chartW = width - padding.left - padding.right;
    const chartH = height - padding.top - padding.bottom;

    const min = Math.min(...data) * 0.9;
    const max = Math.max(...data) * 1.1 || 1;

    const points = data.map((val, i) => {
        const x = padding.left + (i / (data.length - 1)) * chartW;
        const y = padding.top + chartH - ((val - min) / (max - min)) * chartH;
        return { x, y };
    });

    const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

    const areaD = pathD + ` L ${points[points.length - 1].x.toFixed(1)} ${height - padding.bottom} L ${points[0].x.toFixed(1)} ${height - padding.bottom} Z`;

    const lastPoint = points[points.length - 1];
    const trend = data[data.length - 1] >= data[0];
    const strokeColor = trend ? '#e8c584' : '#ef4444';

    return (
        <div className="relative rounded-2xl bg-black/40 border border-white/5 p-4 shadow-inner mt-4 overflow-hidden flex flex-col justify-center">
            <div className="flex items-center justify-between mb-3 relative z-10 mx-1">
                <span className="text-white/60 text-xs flex items-center gap-1.5 font-semibold tracking-wider uppercase">
                    <TrendingUp size={14} className={trend ? 'text-yellow-400' : 'text-red-400'} />
                    ประวัติชิป (30 รอบล่าสุด)
                </span>
                <span className={`text-sm font-bold tracking-wider ${trend ? 'text-yellow-400' : 'text-red-400'}`}>
                    {formatChips(data[data.length - 1])}
                </span>
            </div>
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full relative z-10 flex-1" style={{ height: '80px', minHeight: '80px' }}>
                <defs>
                    <linearGradient id="chipGradGold" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#e8c584" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="#e8c584" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="chipGradRed" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#ef4444" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
                    </linearGradient>
                </defs>
                <path d={areaD} fill={trend ? "url(#chipGradGold)" : "url(#chipGradRed)"} />
                <path d={pathD} fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx={lastPoint.x} cy={lastPoint.y} r="4" fill={strokeColor} />
            </svg>
        </div>
    );
}

export default function ProfileScreen() {
    const setScreen = useGameStore(s => s.setScreen);
    const profile = loadProfile()!;
    const stats = useMemo(() => loadStats(), []);

    const [name, setName] = useState(profile.name);
    const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
    const [saved, setSaved] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleSaveName = () => {
        if (name.trim().length === 0) return;
        SFX.betConfirm();
        saveProfile({ ...profile, name: name.trim() });
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
    };

    const handleAvatarClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (ev) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                const size = 150;
                canvas.width = size;
                canvas.height = size;
                if (ctx) {
                    const minSide = Math.min(img.width, img.height);
                    const sx = (img.width - minSide) / 2;
                    const sy = (img.height - minSide) / 2;
                    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
                    const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
                    saveProfile({ ...profile, avatarUrl: dataUrl });
                    setAvatarUrl(dataUrl);
                }
            };
            img.src = ev.target?.result as string;
        };
        reader.readAsDataURL(file);
    };

    return (
        <ClubPage title="โปรไฟล์" back={() => { SFX.click(); setScreen('MENU'); }}
            extra={<span className="balance"><ChipIcon />{formatChips(profile.chips,true)}</span>}>
            <div className="club-body">
                <form className="edit-name" onSubmit={e => { e.preventDefault(); handleSaveName(); }}>
                    <button type="button" className="portrait" aria-label="เปลี่ยนรูปโปรไฟล์" onClick={handleAvatarClick}
                        style={{ backgroundColor: profile.avatarColor }}>
                        {avatarUrl ? <img src={avatarUrl} alt="" /> : profile.name.charAt(0).toUpperCase()}
                        <UserPen size={17} />
                    </button>
                    <input ref={fileInputRef} hidden type="file" accept="image/*" onChange={handleFileChange} />
                    <input className="club-input" value={name} maxLength={20} aria-label="ชื่อผู้เล่น"
                        onChange={e => { setName(e.target.value); setSaved(false); }} />
                    <button className="btn-gold" disabled={!name.trim() || name.trim() === profile.name} aria-label="บันทึกชื่อ">
                        {saved ? <Check /> : 'บันทึก'}
                    </button>
                </form>
                <h3>สถิติการเล่น</h3>
                <div className="stats">
                    <DonutChart wins={stats.wins} losses={stats.losses} draws={stats.draws} />
                    <dl>
                        <div><dt>เล่นทั้งหมด</dt><dd>{stats.totalRounds} ตา</dd></div>
                        <div><dt>ชนะ</dt><dd>{stats.wins}</dd></div>
                        <div><dt>แพ้</dt><dd>{stats.losses}</dd></div>
                        <div><dt>เสมอ</dt><dd>{stats.draws}</dd></div>
                    </dl>
                </div>
                <dl>
                    <div><dt>ชนะติดต่อกันสูงสุด</dt><dd>{stats.bestStreak} ตา</dd></div>
                    <div><dt>ชิปที่ได้สูงสุดในตาเดียว</dt><dd>{formatChips(stats.maxChipsWon)}</dd></div>
                </dl>
                <ChipHistoryChart data={stats.chipHistory} />
            </div>
        </ClubPage>
    );
}
