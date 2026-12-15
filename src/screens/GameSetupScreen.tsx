import { useState } from 'react';
import { ChevronRight, Crown, Lock, Search, Users, Volume2, Shuffle, Globe, UserRound } from 'lucide-react';
import { ClubPage, Dialog } from '../components/Club';
import { CasinoChip } from '../components/PlayingPieces';
import { ChipIcon } from '../components/ChipIcon';
import { chipColor } from '../utils/chipColors';
import { useGameStore } from '../store/useGameStore';
import { useOnlineStore } from '../store/useOnlineStore';
import { loadProfile, loadSettings } from '../utils/storage';
import { formatChips, numberToThaiVoice } from '../utils/formatChips';
import { ROOMS } from '../types/game';
import type { RoomConfig } from '../types/game';
import { SFX, speakPhrase } from '../utils/sound';
import { roomSceneAsset } from '../utils/gameArt';

const categories = [
    ['STANDARD','ทั่วไป'], ['HIGH_STAKES','เดิมพันสูง'], ['EXPERT','เซียน'], ['LEGENDARY','ตำนาน'], ['ULTIMATE','สูงสุด'],
] as const;

export default function GameSetupScreen() {
    const { setScreen, initGame } = useGameStore();
    const profile = loadProfile()!;
    const settings = loadSettings();

    const [step, setStep] = useState<'room' | 'config'>('room');

    const [searchRoomId, setSearchRoomId] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [searchError, setSearchError] = useState('');
    const [showSearchModal, setShowSearchModal] = useState(false);
    const { searchRoom } = useOnlineStore();

    const [starting, setStarting] = useState(false);
    const [selectedRoom, setSelectedRoom] = useState<RoomConfig>(
        ROOMS.find(r => r.id === settings.lastRoomId) || ROOMS[1]
    );
    const [playerCount, setPlayerCount] = useState(settings.lastPlayerCount);
    const [humanIsDealer, setHumanIsDealer] = useState(settings.lastHumanIsDealer);

    const canBeDealer = profile.chips >= selectedRoom.dealerMinCapital;

    const [selectedCategory, setSelectedCategory] = useState<'STANDARD' | 'HIGH_STAKES' | 'EXPERT' | 'LEGENDARY' | 'ULTIMATE'>('STANDARD');

    const handleSelectRoom = (room: RoomConfig) => {
        SFX.click();
        setSelectedRoom(room);
        setHumanIsDealer(false);
        setStep('config');
    };

    const handleStart = () => {
        SFX.betConfirm();
        const finalDealer = canBeDealer ? humanIsDealer : false;
        setStarting(true);
        initGame({
            playerCount,
            humanIsDealer: finalDealer,
            room: selectedRoom,
        });
    };

    const handleQuickStart = () => {
        SFX.betConfirm();
        // Pick the best-fit room: highest room where player has ≥ 5× minBet (comfortable play)
        const comfortableRooms = ROOMS.filter(r => profile.chips >= r.minBet * 5);
        const affordableRooms = ROOMS.filter(r => profile.chips >= r.minBet);
        // Prefer comfortable rooms, fallback to any affordable room
        const candidates = comfortableRooms.length > 0 ? comfortableRooms : affordableRooms;
        if (candidates.length === 0) return;

        // Pick the highest tier room (last in sorted list), with 30% chance to go one tier lower for variety
        let roomIndex = candidates.length - 1;
        if (candidates.length >= 2 && Math.random() < 0.3) {
            roomIndex = candidates.length - 2;
        }
        const bestRoom = candidates[roomIndex];

        // Random player count 4-7 (sweet spot for card games)
        const randomPlayers = 4 + Math.floor(Math.random() * 4);
        // Random dealer (only if affordable)
        const canDeal = profile.chips >= bestRoom.dealerMinCapital;
        const randomDealer = canDeal && Math.random() < 0.3;
        setStarting(true);
        initGame({
            playerCount: randomPlayers,
            humanIsDealer: randomDealer,
            room: bestRoom,
        });
    };

    const handleSearchRoom = async () => {
        if (!searchRoomId.trim() || isSearching) return;

        setIsSearching(true);
        setSearchError('');

        try {
            const success = await searchRoom(searchRoomId.trim().toUpperCase());
            if (success) {
                setScreen('ONLINE_JOIN');
            } else {
                setSearchError('ไม่พบหมายเลขห้องนี้');
            }
        } catch {
            setSearchError('เกิดข้อผิดพลาดในการค้นหา');
        } finally {
            setIsSearching(false);
        }
    };

    const canPlay = ROOMS.some(room => profile.chips >= room.minBet);
    const back = () => {
        if (starting) return;
        SFX.click();
        if (step === 'config') setStep('room');
        else setScreen('MENU');
    };

    return (
        <ClubPage className="setup" title={step === 'room' ? 'เลือกโต๊ะ' : 'ตั้งค่าโต๊ะ'} back={back}
            extra={<button className="balance" onClick={() => speakPhrase(numberToThaiVoice(profile.chips) + ' ชิป')}><ChipIcon />{formatChips(profile.chips,true)}</button>}>
            {step === 'room' ? <>
                <nav className="club-tabs">
                    {categories.map(([key, label]) => <button key={key} aria-pressed={selectedCategory === key}
                        onClick={() => { SFX.click(); setSelectedCategory(key); speakPhrase('ระดับ' + label); }}>{label}</button>)}
                </nav>
                <div className="room-list" key={selectedCategory}>
                    {ROOMS.filter(r => r.category === selectedCategory).map((room,i) => {
                        const locked = profile.chips < room.minBet;
                        return <div key={room.id} className="room-row" style={{ animationDelay: i * 45 + 'ms' }}>
                            <button onClick={() => handleSelectRoom(room)} disabled={locked || starting}>
                                <span className="room-chip"><CasinoChip count={i+1} color={chipColor(i,room.category)} /></span>
                                <span><b>{room.name}</b><small>ทุนเจ้ามือ {formatChips(room.dealerMinCapital)}</small></span>
                                <strong>{formatChips(room.minBet)} – {formatChips(room.maxBet)}</strong>
                                {locked ? <Lock aria-label="ชิปไม่พอ" /> : <ChevronRight />}
                            </button>
                            {settings.voiceEnabled && <button className="narrate" aria-label={'ฟังรายละเอียดโต๊ะ' + room.name}
                                onClick={() => speakPhrase('โต๊ะ' + room.name + ' ขั้นต่ำ ' + numberToThaiVoice(room.minBet) + ' ถึง ' + numberToThaiVoice(room.maxBet) + ' ทุนเจ้ามือ ' + numberToThaiVoice(room.dealerMinCapital))}>
                                <Volume2 size={18} />
                            </button>}
                        </div>;
                    })}
                </div>
                <footer className="action-pair">
                    <button className="btn-dark" disabled={starting} onClick={() => { SFX.click(); setShowSearchModal(true); }}><Search /> ค้นหาห้อง</button>
                    <button className="btn-gold" disabled={!canPlay || starting} onClick={handleQuickStart}><Shuffle /> {starting ? 'กำลังเข้าโต๊ะ' : 'เล่นทันที'}</button>
                </footer>
            </> : <>
                <div className="club-body room-options">
                    <div className="room-view" style={{ backgroundImage: 'linear-gradient(90deg,#021610eb,transparent),url(' + roomSceneAsset(selectedCategory) + ')' }}>
                        <strong>{selectedRoom.name}</strong>
                        <span>เดิมพัน {formatChips(selectedRoom.minBet)} – {formatChips(selectedRoom.maxBet)} ชิป</span>
                    </div>
                    <h3><Users size={18} /> จำนวนผู้เล่นรวมเจ้ามือ</h3>
                    <div className="choice-line seats-choice">
                        {[2,3,4,5,6,7,8,9,10].map(n =>
                            <button key={n} aria-pressed={playerCount === n} onClick={() => { SFX.click(); setPlayerCount(n); speakPhrase(n + ' คน'); }}>{n}</button>)}
                    </div>
                    <h3>คุณจะเล่นเป็นใคร</h3>
                    <div className="choice-line roles">
                        <button aria-pressed={!humanIsDealer} onClick={() => { SFX.click(); setHumanIsDealer(false); speakPhrase('ลูกขา'); }}><UserRound /> ลูกขา</button>
                        <button aria-pressed={humanIsDealer} disabled={!canBeDealer} onClick={() => { SFX.click(); setHumanIsDealer(true); speakPhrase('เจ้ามือ'); }}>
                            {canBeDealer ? <Crown /> : <Lock />} เจ้ามือ
                        </button>
                    </div>
                    <small>เจ้ามือต้องมีอย่างน้อย {formatChips(selectedRoom.dealerMinCapital)} ชิป</small>
                </div>
                <footer className="action-pair">
                    <button className="btn-dark" disabled={starting} onClick={() => {
                        SFX.click();
                        useOnlineStore.getState().createRoom({ playerCount, humanIsDealer: canBeDealer && humanIsDealer, room: selectedRoom });
                        setScreen('ONLINE_PLAYING');
                    }}><Globe /> สร้างห้องออนไลน์</button>
                    <button className="btn-gold" disabled={starting} onClick={handleStart}>{starting ? 'กำลังเข้าโต๊ะ' : 'เล่นกับบอต'}</button>
                </footer>
            </>}
            {showSearchModal && <Dialog title="ค้นหาห้องออนไลน์" close={() => { if (!isSearching) setShowSearchModal(false); }}>
                <form onSubmit={e => { e.preventDefault(); void handleSearchRoom(); }}>
                    <input className="club-input" autoFocus placeholder="รหัสห้อง 6 ตัว" aria-label="รหัสห้อง" value={searchRoomId} maxLength={6}
                        onChange={e => { setSearchRoomId(e.target.value.toUpperCase()); setSearchError(''); }} />
                    {searchError && <p className="mt-3 text-red-300" role="alert">{searchError}</p>}
                    <button className="btn-gold mt-6 w-full" disabled={isSearching || !searchRoomId.trim()}>{isSearching ? 'กำลังค้นหา' : 'ค้นหา'}</button>
                </form>
            </Dialog>}
        </ClubPage>
    );
}
