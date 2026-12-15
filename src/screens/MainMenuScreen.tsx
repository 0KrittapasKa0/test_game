import { TitleScene, RulesKey } from '../components/Club';
import { Play, Settings, Gift, Mail } from 'lucide-react';
import { ChipIcon } from '../components/ChipIcon';
import { useGameStore } from '../store/useGameStore';
import { loadProfile, loadMails, checkAndGenerateReliefMail } from '../utils/storage';
import { SFX, speakWelcome, speakPhrase, BGM } from '../utils/sound';
import { formatChips } from '../utils/formatChips';
import { useEffect, useState } from 'react';

let hasGreeted = false; // Module-level flag to track if we've already greeted the player

export default function MainMenuScreen() {
    const setScreen = useGameStore(s => s.setScreen);
    const profile = loadProfile()!;
    const [hasUnreadMails] = useState(() => {
        checkAndGenerateReliefMail();
        return loadMails().some(m => !m.isRead);
    });

    useEffect(() => {
        // อ้างอิง Browser Autoplay Policy: เสียงจะดังได้ก็ต่อเมื่อผู้เล่นมี Reaction กับหน้าเว็บก่อน (เช่น แตะจอ, ขยับเมาส์คลิก)
        const playWelcome = () => {
            if (!hasGreeted) {
                hasGreeted = true;
                // หน่วงเวลาเล็กน้อยให้ดูเป็นธรรมชาติ
                setTimeout(() => speakWelcome(profile?.name), 300);
            }
            BGM.play('MENU');
            // ลบ Event ออกเพื่อไม่ให้ทำงานซ้ำ
            window.removeEventListener('pointerdown', playWelcome);
            window.removeEventListener('keydown', playWelcome);
        };

        if (!hasGreeted) {
            // เช็คว่าผู้ใช้เคยมีปฏิสัมพันธ์กับเว็บหรือยัง (เช่น แตะข้ามโหลดเกม)
            if (navigator.userActivation && navigator.userActivation.hasBeenActive) {
                playWelcome();
            } else {
                // ดักการกระทำครั้งแรกของผู้เล่นบนหน้าจอเพื่อปลดล็อกเสียง
                window.addEventListener('pointerdown', playWelcome);
                window.addEventListener('keydown', playWelcome);
            }
        } else {
            BGM.play('MENU');
        }

        return () => {
            window.removeEventListener('pointerdown', playWelcome);
            window.removeEventListener('keydown', playWelcome);
        };
    }, [profile?.name]);

    const nav = (screen: Parameters<typeof setScreen>[0]) => {
        SFX.navigate();
        setScreen(screen);
    };

    return (
        <TitleScene profile={
            <button className="player-key" onClick={() => nav('PROFILE')} aria-label="โปรไฟล์">
                <span className="portrait" style={{ backgroundColor: profile.avatarColor }}>
                    {profile.avatarUrl ? <img src={profile.avatarUrl} alt="" /> : profile.name.charAt(0).toUpperCase()}
                </span>
                <span><strong>{profile.name}</strong><span><ChipIcon /> {formatChips(profile.chips, true)}</span></span>
            </button>
        } tools={
            <button className="round-key" onClick={() => nav('SETTINGS')} aria-label="ตั้งค่า"><Settings /></button>
        }>
            <button className="btn-gold start-key" onClick={() => { speakPhrase('เลือกโต๊ะ'); nav('GAME_SETUP'); }}>
                <Play fill="currentColor" /> เลือกโต๊ะ
            </button>
            <nav className="club-nav">
                <button onClick={() => nav('ACTIVITIES')}><Gift />กิจกรรมรับชิป</button>
                <button onClick={() => nav('MAILBOX')}><Mail />จดหมาย{hasUnreadMails && <i aria-label="ยังไม่ได้อ่าน" />}</button>
                <RulesKey />
            </nav>
        </TitleScene>
    );
}
