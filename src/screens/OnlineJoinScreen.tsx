import { useState } from 'react';
import { ClubPage, RoomCode } from '../components/Club';
import { UserRound, Crown, Eye } from 'lucide-react';
import { useOnlineStore } from '../store/useOnlineStore';
import { useGameStore } from '../store/useGameStore';
import { loadProfile } from '../utils/storage';
import { formatChips } from '../utils/formatChips';

export default function OnlineJoinScreen() {
    const { joinRoom, leaveRoom, roomId, connectionStatus, hostRoomInfo } = useOnlineStore();
    const { setScreen } = useGameStore();
    const profile = loadProfile()!;

    const [selectedRole, setSelectedRole] = useState<'player' | 'dealer' | 'spectator'>('player');
    const [isJoining, setIsJoining] = useState(false);
    const [joinError, setJoinError] = useState<string | null>(null);
    const userChips = profile?.chips || 0;

    const minCapital = hostRoomInfo?.config.room.dealerMinCapital || 0;
    const minBet = hostRoomInfo?.config.room.minBet || 0;

    const maxPlayers = hostRoomInfo?.config.playerCount || 5;
    const currentPlayers = hostRoomInfo?.currentPlayersCount || 1;
    const isMissingOne = currentPlayers === maxPlayers - 1;
    const noDealer = !hostRoomInfo?.hasDealer;

    // Constraint 1: If 1 slot left and no dealer, they MUST be dealer (if they have chips) or spectator
    const mustBeDealer = isMissingOne && noDealer;

    const canBeDealer = !hostRoomInfo?.hasDealer && userChips >= minCapital;

    // Player constraint: Room is not full (or room is full but we are missing a dealer and we are forced to be dealer)
    const isRoomFull = currentPlayers >= maxPlayers;
    const canBePlayer = !mustBeDealer && !isRoomFull && userChips >= minBet;

    const role = selectedRole === 'spectator' ? 'spectator'
        : selectedRole === 'player' && canBePlayer ? 'player'
        : canBeDealer ? 'dealer' : canBePlayer ? 'player' : 'spectator';

    // Check if roles should be visible at all
    const showPlayerButton = !isRoomFull;
    const showDealerButton = !hostRoomInfo?.hasDealer;

    const handleJoin = async () => {
        setIsJoining(true);
        setJoinError(null);

        // This targets the connected host via the store
        const success = await joinRoom(role);

        if (success) {
            setIsJoining(false);
            setScreen('ONLINE_PLAYING');
        } else {
            setJoinError("ไม่สามารถเข้าห้องได้ (ห้องอาจเต็ม หรือถูกปฏิเสธ)");
            setIsJoining(false);
        }
    };

    const handleBack = () => {
        leaveRoom();
        setScreen('GAME_SETUP');
    };

    return (
        <ClubPage title="เข้าห้องออนไลน์" back={handleBack} extra={
            roomId && <RoomCode className="balance" id={roomId} />
        }>
            <div className="club-body room-options">
                <h2 className="text-2xl font-bold">{hostRoomInfo?.config.room.name}</h2>
                <p>ผู้เล่น {currentPlayers} จาก {maxPlayers} คน · {noDealer ? 'ยังไม่มีเจ้ามือ' : 'มีเจ้ามือแล้ว'}</p>
                <p>เดิมพัน {formatChips(minBet)} – {formatChips(hostRoomInfo?.config.room.maxBet ?? 0)} ชิป</p>
                <h3>คุณมี {formatChips(userChips,true)} ชิป</h3>
                <div className="choice-line roles">
                    {showPlayerButton && <button disabled={!canBePlayer} aria-pressed={role === 'player'} onClick={() => setSelectedRole('player')}><UserRound />ลูกขา</button>}
                    {showDealerButton && <button disabled={!canBeDealer} aria-pressed={role === 'dealer'} onClick={() => setSelectedRole('dealer')}><Crown />เจ้ามือ</button>}
                    <button aria-pressed={role === 'spectator'} onClick={() => setSelectedRole('spectator')}><Eye />ผู้ชม</button>
                </div>
                <small>{mustBeDealer && 'ที่นั่งสุดท้ายสำหรับเจ้ามือเท่านั้น '}เจ้ามือต้องมีอย่างน้อย {formatChips(minCapital)} ชิป</small>
                {joinError && <p role="alert" className="text-red-300">{joinError}</p>}
                <button className="btn-gold mt-6 w-full" disabled={isJoining || connectionStatus !== 'CONNECTED'} onClick={handleJoin}>
                    {isJoining ? 'กำลังเข้าห้อง' : role === 'spectator' ? 'เข้าชมเกม' : 'ร่วมโต๊ะ'}
                </button>
            </div>
        </ClubPage>
    );
}
