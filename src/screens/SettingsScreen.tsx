import { useState } from 'react';
import { Volume2, Mic, Download, Upload, Bug, Facebook, Coins, Cpu, Gamepad2, UserCircle, Music } from 'lucide-react';
import { ClubPage } from '../components/Club';
import { useGameStore } from '../store/useGameStore';
import { loadSettings, saveSettings, exportGameData, importGameData } from '../utils/storage';
import { SFX, speakPhrase, BGM } from '../utils/sound';
import { GAME_VERSION } from '../version';

function Switch({ label, checked, toggle, icon }: {
    label: string; checked: boolean; toggle: () => void; icon: React.ReactNode;
}) {
    return <button className="setting" role="switch" aria-checked={checked} onClick={toggle}>
        {icon}{label}<span className="switch" />
    </button>;
}

type TabType = 'GENERAL' | 'ACCOUNT' | 'SUPPORT';

export default function SettingsScreen() {
    const setScreen = useGameStore(s => s.setScreen);
    const settings = loadSettings();

    const [activeTab, setActiveTab] = useState<TabType>('GENERAL');

    const [soundEnabled, setSoundEnabled] = useState(settings.soundEnabled);
    const [bgmVolume, setBgmVolumeState] = useState(settings.bgmVolume ?? 0.05);
    const [voiceEnabled, setVoiceEnabled] = useState(settings.voiceEnabled ?? true);
    const [fullChipFormat, setFullChipFormat] = useState(settings.fullChipFormat ?? false);
    const [graphicQuality, setGraphicQuality] = useState(settings.graphicQuality ?? 'HIGH');

    // Account Transfer States
    const [showImport, setShowImport] = useState(false);
    const [importData, setImportData] = useState('');
    const [transferMsg, setTransferMsg] = useState('');

    const toggleSound = () => {
        const newVal = !soundEnabled;
        setSoundEnabled(newVal);
        saveSettings({ soundEnabled: newVal });
        if (newVal) SFX.click();
    };

    const handleBgmVolumeChange = (newVal: number) => {
        setBgmVolumeState(newVal);
        saveSettings({ bgmVolume: newVal });
        BGM.setVolume(newVal);
    };

    const toggleVoice = () => {
        const newVal = !voiceEnabled;
        setVoiceEnabled(newVal);
        saveSettings({ voiceEnabled: newVal });
        if (soundEnabled) SFX.click();
    };

    const toggleFullChipFormat = () => {
        const newVal = !fullChipFormat;
        setFullChipFormat(newVal);
        saveSettings({ fullChipFormat: newVal });
        if (soundEnabled) SFX.click();
    };

    const setQuality = (quality: 'LOW' | 'STANDARD' | 'HIGH') => {
        setGraphicQuality(quality);
        saveSettings({ graphicQuality: quality });
        if (soundEnabled) SFX.click();
    };

    const handleExport = async () => {
        SFX.click();
        const data = exportGameData();
        if (data) {
            try {
                await navigator.clipboard.writeText(data);
                speakPhrase('คัดลอกรหัสข้อมูลเรียบร้อยค่ะ');
                setTransferMsg('คัดลอกสำเร็จ');
                setTimeout(() => setTransferMsg(''), 3000);
            } catch {
                setTransferMsg('ไม่สามารถคัดลอกได้อัตโนมัติ');
            }
        }
    };

    const handleImport = () => {
        SFX.click();
        if (!importData.trim()) return;

        const success = importGameData(importData);
        if (success) {
            speakPhrase('โหลดข้อมูลสำเร็จ กำลังรีสตาร์ทเกมค่ะ');
            setTransferMsg('นำเข้าสำเร็จ! กำลังโหลด...');
            setTimeout(() => {
                window.location.reload(); // Reload to apply new storage data
            }, 1500);
        } else {
            speakPhrase('ข้อมูลไม่ถูกต้องค่ะ');
            setTransferMsg('รหัสข้อมูลไม่ถูกต้อง');
            setTimeout(() => setTransferMsg(''), 3000);
        }
    };

    const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
        { id: 'GENERAL', label: 'ทั่วไป', icon: <Gamepad2 size={18} /> },
        { id: 'ACCOUNT', label: 'บัญชี', icon: <UserCircle size={18} /> },
        { id: 'SUPPORT', label: 'ช่วยเหลือ', icon: <Bug size={18} /> },
    ];

    return (
        <ClubPage title="ตั้งค่า" back={() => { SFX.navigate(); setScreen('MENU'); }} extra={<small>{GAME_VERSION}</small>}>
            <nav className="club-tabs">
                {tabs.map(tab => <button key={tab.id} aria-pressed={activeTab === tab.id}
                    onClick={() => { SFX.click(); setActiveTab(tab.id); }}>{tab.icon}{tab.label}</button>)}
            </nav>
            <div className="club-body settings" key={activeTab}>
                {activeTab === 'GENERAL' && <>
                    <Switch icon={<Volume2 />} label="เสียงเกม" checked={soundEnabled} toggle={toggleSound} />
                    {soundEnabled && <label className="setting">
                        <Music /> เพลง
                        <input type="range" aria-label="ความดังของเพลง" min="0" max="0.2" step="0.01" value={bgmVolume}
                            onChange={e => handleBgmVolumeChange(Number(e.target.value))} />
                        <b>{Math.round(bgmVolume * 500)}%</b>
                    </label>}
                    <Switch icon={<Mic />} label="เสียงพากย์" checked={voiceEnabled} toggle={toggleVoice} />
                    <Switch icon={<Coins />} label="แสดงชิปเต็มจำนวน" checked={fullChipFormat} toggle={toggleFullChipFormat} />
                    <h3><Cpu /> คุณภาพกราฟิก</h3>
                    <div className="choice-line">
                        {([['LOW','ประหยัด'],['STANDARD','มาตรฐาน'],['HIGH','สูงสุด']] as const).map(([key,label]) =>
                            <button key={key} aria-pressed={graphicQuality === key} onClick={() => setQuality(key)}>{label}</button>)}
                    </div>
                    <small>{graphicQuality === 'LOW' ? 'ลดการเคลื่อนไหวและตัดเงาออก' : graphicQuality === 'STANDARD' ?
                        'ลดรายละเอียดฉากและแสดงอีโมจิบนโต๊ะน้อยลง' : 'แสดงแสงเงาและการเคลื่อนไหวครบทุกจังหวะ'}</small>
                </>}
                {activeTab === 'ACCOUNT' && <div className="panel-stack">
                    <h3>ย้ายข้อมูลเกม</h3>
                    <p>คัดลอกรหัสจากเครื่องเดิม แล้วนำไปวางในเครื่องที่ต้องการเล่นต่อ</p>
                    {showImport ? <>
                        <textarea className="club-input" rows={3} placeholder="วางรหัสข้อมูลเกม" aria-label="รหัสข้อมูลเกม"
                            value={importData} onChange={e => setImportData(e.target.value)} />
                        <small>เมื่อนำเข้า ข้อมูลจากรหัสจะแทนที่ข้อมูลเกมในเครื่องนี้</small>
                        <div className="action-pair">
                            <button className="btn-dark" onClick={() => setShowImport(false)}>ยกเลิก</button>
                            <button className="btn-gold" disabled={!importData.trim()} onClick={handleImport}>นำเข้า</button>
                        </div>
                    </> : <>
                        <button className="btn-dark" onClick={handleExport}><Upload /> ส่งออกข้อมูล</button>
                        <button className="btn-dark" onClick={() => setShowImport(true)}><Download /> นำเข้าข้อมูล</button>
                    </>}
                    <p role="status">{transferMsg}</p>
                </div>}
                {activeTab === 'SUPPORT' && <div className="panel-stack">
                    <h3>พบปัญหาระหว่างเล่นเกม?</h3>
                    <p>แจ้งผู้พัฒนาได้ทาง Facebook พร้อมบอกรุ่นอุปกรณ์และสิ่งที่เกิดขึ้น</p>
                    <a className="btn-dark" href="https://www.facebook.com/krittapas.kaewsinchai.2025" target="_blank" rel="noopener noreferrer"><Facebook /> ติดต่อผ่าน Facebook</a>
                </div>}
            </div>
        </ClubPage>
    );
}
