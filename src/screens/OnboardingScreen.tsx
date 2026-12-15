import { useState, useRef, useEffect } from 'react';
import { TitleScene } from '../components/Club';
import { useGameStore } from '../store/useGameStore';
import { AVATAR_COLORS } from '../types/game';
import type { AvatarColor } from '../types/game';
import { createDefaultProfile, saveProfile } from '../utils/storage';
import { SFX, speakPhrase } from '../utils/sound';
import { Camera, UserRound } from 'lucide-react';

/**
 * Compress an image file to a small base64 JPEG string.
 * - Scales down to max 150x150
 * - Compresses to JPEG quality 0.7
 */
function compressImage(file: File, maxSize = 150): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                // Crop to square from center
                const min = Math.min(img.width, img.height);
                const sx = (img.width - min) / 2;
                const sy = (img.height - min) / 2;
                canvas.width = maxSize;
                canvas.height = maxSize;
                const ctx = canvas.getContext('2d')!;
                ctx.drawImage(img, sx, sy, min, min, 0, 0, maxSize, maxSize);
                const base64 = canvas.toDataURL('image/jpeg', 0.7);
                resolve(base64);
            };
            img.onerror = reject;
            img.src = reader.result as string;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

export default function OnboardingScreen() {
    const setScreen = useGameStore(s => s.setScreen);
    const [name, setName] = useState('');
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
    const [randomColor] = useState<AvatarColor>(() => AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)]);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Initial load: random color and welcome sounds
    useEffect(() => {
        // Play welcome SFX
        SFX.dealStart();
        // Delay TTS slightly for better effect
        const timer = window.setTimeout(() => {
            speakPhrase('ยินดีต้อนรับเข้าสู่เกมป๊อกเด้งค่ะ เชิญตั้งชื่อผู้เล่นได้เลยค่ะ');
        }, 800);
        return () => window.clearTimeout(timer);
    }, []);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const compressed = await compressImage(file);
            setAvatarUrl(compressed);
            SFX.click();
        } catch {
            console.warn('Image compression failed');
        }
    };

    const handleStart = () => {
        if (name.trim().length === 0) return;
        SFX.betConfirm();
        const profile = createDefaultProfile(name.trim(), randomColor, avatarUrl || undefined);
        saveProfile(profile);

        setScreen('MENU');
    };

    const canStart = name.trim().length > 0;

    return (
        <TitleScene form>
            <form className="signup" onSubmit={e => { e.preventDefault(); handleStart(); }}>
                <h1>ตั้งชื่อผู้เล่น</h1>
                <button type="button" className="portrait" style={{ backgroundColor: randomColor }}
                    onClick={() => fileInputRef.current?.click()} aria-label="เลือกรูปโปรไฟล์">
                    {avatarUrl ? <img src={avatarUrl} alt="" /> : name.trim().charAt(0).toUpperCase() || <UserRound size={42} />}
                    <span><Camera size={18} /></span>
                </button>
                <input type="file" ref={fileInputRef} hidden accept="image/*" onChange={handleFileChange} />
                <input className="club-input" aria-label="ชื่อผู้เล่น" placeholder="ชื่อที่ใช้ในเกม" maxLength={20}
                    value={name} onChange={e => setName(e.target.value)} />
                <button className="btn-gold" disabled={!canStart}>ไปที่เมนูหลัก</button>
            </form>
        </TitleScene>
    );
}
