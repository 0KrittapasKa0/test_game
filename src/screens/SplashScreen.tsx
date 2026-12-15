import { Play } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { SFX, unlockSpeech } from '../utils/sound';
import { TitleScene, RulesKey } from '../components/Club';

export default function SplashScreen() {
    const completeSplash = useGameStore(s => s.completeSplash);
    return (
        <TitleScene>
            <button className="btn-gold start-key" onClick={() => {
                unlockSpeech();
                SFX.navigate();
                completeSplash();
            }}>
                <Play fill="currentColor" /> เริ่มเกม
            </button>
            <RulesKey />
        </TitleScene>
    );
}
