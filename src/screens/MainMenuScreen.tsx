import { TitleScene, RulesKey } from '../components/Club';
import { Play, Settings, Gift, Mail } from 'lucide-react';
import { ChipIcon } from '../components/ChipIcon';
import { useGameStore } from '../store/useGameStore';
import { loadProfile, loadMails, checkAndGenerateReliefMail } from '../utils/storage';
import { SFX, speakWelcome, speakPhrase, unlockSpeech, BGM } from '../utils/sound';
import { formatChips } from '../utils/formatChips';
import { useEffect, useState } from 'react';

let hasGreeted = false;

export default function MainMenuScreen() {
    const setScreen = useGameStore(s => s.setScreen);
    const profile = loadProfile()!;
    const [hasUnreadMails] = useState(() => {
        checkAndGenerateReliefMail();
        return loadMails().some(m => !m.isRead);
    });

    useEffect(() => {
        if (hasGreeted) {
            BGM.play('MENU');
            return;
        }

        // The first menu interaction now unlocks audio for the whole game.
        let welcomeTimer: number;
        const startAudio = () => {
            unbind();
            hasGreeted = true;
            unlockSpeech();
            BGM.play('MENU');
            welcomeTimer = window.setTimeout(() => speakWelcome(profile.name), 300);
        };
        const unbind = () => {
            window.removeEventListener('click', startAudio, true);
            window.removeEventListener('keydown', startAudio, true);
        };
        window.addEventListener('click', startAudio, true);
        window.addEventListener('keydown', startAudio, true);
        return () => {
            unbind();
            window.clearTimeout(welcomeTimer);
        };
    }, [profile.name]);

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
