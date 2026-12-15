import { useOnlineStore } from '../store/useOnlineStore';
import { useGameStore } from '../store/useGameStore';
import { useOnlineEmoji } from '../hooks/useOnlineEmoji';
import { useEffect, useState } from 'react';
import { SFX, BGM } from '../utils/sound';
import { loadProfile, saveProfile } from '../utils/storage';
import PlayingTable, { LeaveDialog } from '../components/PlayingTable';
import { RoomCode } from '../components/Club';

import EmojiPicker from '../components/EmojiPicker';
export default function OnlineGameScreen() {
    const config = useOnlineStore(s => s.config);
    const players = useOnlineStore(s => s.players);
    const roomId = useOnlineStore(s => s.roomId);
    const localPlayerId = useOnlineStore(s => s.localPlayerId);
    const leaveRoom = useOnlineStore(s => s.leaveRoom);
    const isHost = useOnlineStore(s => s.isHost);
    const startGame = useOnlineStore(s => s.startGame);
    const nextRound = useOnlineStore(s => s.nextRound);
    const reveal = useOnlineStore(s => s.showCards);
    const gamePhase = useOnlineStore(s => s.gamePhase);
    const connectionStatus = useOnlineStore(s => s.connectionStatus);
    const isSpectating = useOnlineStore(s => s.isSpectating);
    const activePlayerIndex = useOnlineStore(s => s.activePlayerIndex);
    const humanBetConfirmed = useOnlineStore(s => s.humanBetConfirmed);
    const placeBet = useOnlineStore(s => s.placeBet);
    const confirmBet = useOnlineStore(s => s.confirmBet);
    const playerAction = useOnlineStore(s => s.playerAction);
    const setScreen = useGameStore(s => s.setScreen);

    const [showExitConfirm, setShowExitConfirm] = useState(false);

    useEffect(() => {
        if (gamePhase !== 'ROUND_END' || !isHost) return;
        const timerId = window.setTimeout(() => {
            nextRound();
        }, 2950);
        return () => window.clearTimeout(timerId);
    }, [gamePhase, isHost, nextRound]);

    // Emoji system (hook manages state, networking, AI reactions)
    const { emojiEvents, showEmojiPicker, setShowEmojiPicker, handleSendEmoji } = useOnlineEmoji();

    const playerDraw = () => playerAction('draw');
    const playerStay = () => playerAction('stay');

    const activePlayers = players.filter(p => !p.isSpectating);
    const allPlayersReady = activePlayers.every(p => p.isDealer || p.hasActed);
    useEffect(() => {
        if (!roomId || connectionStatus === 'DISCONNECTED') {
            setScreen('MENU');
        }
    }, [roomId, connectionStatus, setScreen]);

    useEffect(() => {
        if (config?.room?.category) {
            BGM.play(config.room.category);
        }
        return () => {
            BGM.stop();
        };
    }, [config?.room?.category]);

    if (!config || !roomId) return null;

    const humanIndex = players.findIndex(p => p.id === localPlayerId);
    const localPlayer = players[humanIndex];
    const isHumanDealer = localPlayer?.isDealer ?? false;
    const humanBet = localPlayer?.bet ?? 0;

    // Calculate total pot on table
    const totalPot = players.reduce((sum, p) => sum + (p.bet ?? 0), 0);

    // Dealer penalty: total pot (all bets already placed before dealing)
    const dealerPenalty = isHumanDealer && gamePhase !== 'BETTING' && gamePhase !== 'WAITING'
        ? Math.min(totalPot, localPlayer?.chips ?? 0)
        : 0;

    // Cost if you leave right now
    const exitCost = isHumanDealer ? dealerPenalty : humanBet;

    // Is game started and we are not just waiting/betting?
    const isGameInProgress = exitCost > 0 || (gamePhase !== 'BETTING' && gamePhase !== 'WAITING' && localPlayer && !isSpectating);

    const handleExitClick = () => {
        if (isSpectating || isGameInProgress) {
            SFX.navigate();
            setShowExitConfirm(true);
        } else {
            handleConfirmExit();
        }
    };

    const handleConfirmExit = () => {
        SFX.navigate();
        setShowExitConfirm(false);

        // Deduct chips if leaving mid-game
        if (!isSpectating && exitCost > 0) {
            const profile = loadProfile();
            if (profile) {
                profile.chips = Math.max(0, profile.chips - exitCost);
                saveProfile(profile);
            }
            // Optional: send a message to host that we surrendered some chips
        }

        leaveRoom();
        setScreen('MENU');
    };

    const canStart = activePlayers.length > 1 && activePlayers.some(p => p.isDealer);
    return (
        <>
            <PlayingTable config={config} local={localPlayer} players={activePlayers} active={players[activePlayerIndex]}
                phase={gamePhase} reveal={reveal} spectator={isSpectating} confirmed={humanBetConfirmed}
                myTurn={gamePhase === 'PLAYER_ACTION' && activePlayerIndex === humanIndex && !localPlayer?.hasActed}
                canDeal={allPlayersReady} onBet={placeBet} onConfirm={confirmBet} onDraw={playerDraw} onStay={playerStay}
                onExit={handleExitClick} onReact={() => setShowEmojiPicker(true)} emojiEvents={emojiEvents}
                roomLabel={<RoomCode id={roomId} />}
                waiting={isHost && canStart ? <button className="btn-gold" onClick={startGame}>เริ่มเกม</button> :
                    <div className="table-note">{canStart ? 'รอเจ้าของห้องเริ่มเกม' : 'รอผู้เล่นเข้าห้อง'}</div>} />
            <EmojiPicker isOpen={showEmojiPicker} onClose={() => setShowEmojiPicker(false)} onSelect={handleSendEmoji} />
            {showExitConfirm && <LeaveDialog cost={isSpectating ? 0 : exitCost}
                close={() => setShowExitConfirm(false)} leave={handleConfirmExit} />}
        </>
    );
}
