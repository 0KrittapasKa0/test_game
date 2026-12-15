import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useGameStore } from '../store/useGameStore';
import { SFX } from '../utils/sound';
import PlayingTable, { LeaveDialog } from './PlayingTable';
import EmojiPicker from './EmojiPicker';
import type { FloatingEmojiEvent } from './FloatingEmoji';
import { tryBotEmoji, trySocialReaction, getContextualEmojiResponse, resetEmojiCooldowns, updateMood } from '../utils/aiEmojiLogic';
import type { EmojiContext } from '../utils/aiEmojiLogic';
import { loadSettings } from '../utils/storage';

export default function GameTable() {
    const players = useGameStore(s => s.players);
    const gamePhase = useGameStore(s => s.gamePhase);
    const showCards = useGameStore(s => s.showCards);
    const config = useGameStore(s => s.config);
    const activePlayerIndex = useGameStore(s => s.activePlayerIndex);
    const aiBettingInProgress = useGameStore(s => s.aiBettingInProgress);
    const isSpectating = useGameStore(s => s.isSpectating);
    const humanBetConfirmed = useGameStore(s => s.humanBetConfirmed);
    const latestAiEvents = useGameStore(s => s.latestAiEvents);
    const placeBet = useGameStore(s => s.placeBet);
    const confirmBet = useGameStore(s => s.confirmBet);
    const playerDraw = useGameStore(s => s.playerDraw);
    const playerStay = useGameStore(s => s.playerStay);
    const nextRound = useGameStore(s => s.nextRound);
    const resetGame = useGameStore(s => s.resetGame);
    const addChips = useGameStore(s => s.addChips);

    const [showExitConfirm, setShowExitConfirm] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [emojiEvents, setEmojiEvents] = useState<FloatingEmojiEvent[]>([]);
    const timeoutsRef = useRef<Set<number>>(new Set());

    useEffect(() => {
        if (gamePhase !== 'ROUND_END') return;
        const timerId = window.setTimeout(() => {
            nextRound();
        }, 2950);
        return () => window.clearTimeout(timerId);
    }, [gamePhase, nextRound]);

    const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
        const id = window.setTimeout(() => {
            timeoutsRef.current.delete(id);
            fn();
        }, ms);
        timeoutsRef.current.add(id);
        return id;
    }, []);

    useEffect(() => {
        const timeouts = timeoutsRef.current;
        return () => {
            timeouts.forEach(id => window.clearTimeout(id));
            timeouts.clear();
        };
    }, []);

    const round = useGameStore(s => s.roundNumber);
    const humanPlayer = players.find(p => p.isHuman);
    const humanIndex = players.findIndex(p => p.isHuman);
    const activePlayers = useMemo(
        () => (isSpectating ? players.filter(p => !p.isHuman) : players),
        [isSpectating, players],
    );
    const isHumanTurn = !isSpectating && gamePhase === 'PLAYER_ACTION' && activePlayerIndex === humanIndex && humanPlayer && !humanPlayer.hasActed;
    const totalPot = useMemo(() => activePlayers.reduce((sum, p) => sum + p.bet, 0), [activePlayers]);

    // Check if game is in progress (bet placed or past betting phase)
    const humanBet = humanPlayer?.bet ?? 0;
    const isHumanDealer = humanPlayer?.isDealer ?? false;
    // Dealer penalty: total pot (all bets already placed before dealing)
    const dealerPenalty = isHumanDealer && gamePhase !== 'BETTING' && config
        ? Math.min(totalPot, humanPlayer?.chips ?? 0)
        : 0;
    const exitCost = isHumanDealer ? dealerPenalty : humanBet;
    const isGameInProgress = exitCost > 0 || (gamePhase !== 'BETTING' && !isSpectating);

    const handleExit = () => {
        if (isGameInProgress) {
            SFX.navigate();
            setShowExitConfirm(true);
        } else {
            SFX.navigate();
            resetGame();
        }
    };

    const handleBetSelect = (amount: number) => {
        if (humanPlayer && config && amount <= (humanPlayer.chips + (humanPlayer.bet ?? 0))) {
            placeBet(amount);
        }
    };

    const handleBetConfirm = () => {
        confirmBet();
    };

    const emojiEventsRef = useRef(emojiEvents);
    useEffect(() => {
        emojiEventsRef.current = emojiEvents;
    }, [emojiEvents]);

    // --- Listen to Join/Leave Events ---
    useEffect(() => {
        if (!latestAiEvents || latestAiEvents.length === 0) return;

        latestAiEvents.forEach(event => {
            const delay = 400 + Math.random() * 800; // Quick reaction

            scheduleTimeout(() => {
                let context: EmojiContext | null = null;
                if (event.type === 'join') {
                    context = 'join_room';
                } else if (event.type === 'leave') {
                    // Decide if they left rich or broke
                    if (event.player.result === 'win' || event.player.result === 'draw') {
                        context = 'leave_win';
                    } else {
                        context = 'leave_lose';
                    }
                }

                if (context) {
                    const emoji = tryBotEmoji(event.player.id, context);
                    if (emoji) {
                        const newEvent: FloatingEmojiEvent = {
                            id: `ai-event-${Date.now()}-${event.player.id}`,
                            playerId: event.player.id,
                            emoji,
                            timestamp: Date.now()
                        };
                        setEmojiEvents(prev => [...prev, newEvent]);
                        scheduleTimeout(() => {
                            setEmojiEvents(prev => prev.filter(e => e.id !== newEvent.id));
                        }, 2500);
                    }
                }
            }, delay);
        });
    }, [latestAiEvents, scheduleTimeout]);

    const handleSendEmoji = useCallback((emoji: string) => {
        if (!humanPlayer) return;

        const newEvent: FloatingEmojiEvent = {
            id: `emoji-${Date.now()}`,
            playerId: humanPlayer.id,
            emoji,
            timestamp: Date.now()
        };

        setEmojiEvents(prev => [...prev, newEvent]);

        // Remove emoji after 2 seconds
        scheduleTimeout(() => {
            setEmojiEvents(prev => prev.filter(e => e.id !== newEvent.id));
        }, 2000);

        const aiPlayers = activePlayers.filter(p => !p.isHuman);
        if (aiPlayers.length === 0) return;

        // Smart contextual response: letting all AIs evaluate if they want to respond
        aiPlayers.forEach((ai) => {
            const delay = 600 + Math.random() * 2500; // Random delay per bot
            scheduleTimeout(() => {
                const aiEmoji = getContextualEmojiResponse(emoji, ai.id);
                if (aiEmoji) {
                    const aiEvent: FloatingEmojiEvent = {
                        id: `emoji-ai-${Date.now()}-${ai.id}`,
                        playerId: ai.id,
                        emoji: aiEmoji,
                        timestamp: Date.now()
                    };

                    setEmojiEvents(prev => [...prev, aiEvent]);
                    scheduleTimeout(() => {
                        setEmojiEvents(prev => prev.filter(e => e.id !== aiEvent.id));
                    }, 2000);
                }
            }, delay);
        });
    }, [humanPlayer, activePlayers, scheduleTimeout]);

    // --- Autonomous AI Emojis (Organic Engine v2) ---
    useEffect(() => {
        const { players: latestPlayers, isSpectating: spectating } = useGameStore.getState();
        const currentPlayers = spectating ? latestPlayers.filter(p => !p.isHuman) : latestPlayers;
        const aiPlayers = currentPlayers.filter(p => !p.isHuman);
        if (aiPlayers.length === 0) return;

        // Reset budgets + cooldowns at round start
        if (gamePhase === 'BETTING') {
            resetEmojiCooldowns();
        }

        // Schedule an emoji with a delay
        const schedule = (playerId: string, emoji: string, delayMs: number) => {
            if (loadSettings().graphicQuality !== 'HIGH' && Math.random() > 0.3) return; // 70% reduction in AI emojis for non-high quality
            scheduleTimeout(() => {
                const event: FloatingEmojiEvent = {
                    id: `ai-${Date.now()}-${Math.random()}`,
                    playerId,
                    emoji,
                    timestamp: Date.now()
                };
                setEmojiEvents(prev => [...prev, event]);
                scheduleTimeout(() => {
                    setEmojiEvents(prev => prev.filter(e => e.id !== event.id));
                }, 2500);
            }, delayMs);
        };

        // --- Herd Mentality: Reacting to other bots ---
        // We look at the latest emoji event. If it's from a bot, others might pile on.
        const currentEmojiEvents = emojiEventsRef.current;
        const latestEvent = currentEmojiEvents[currentEmojiEvents.length - 1];
        if (latestEvent && latestEvent.timestamp > Date.now() - 3000) {
            const isFromBot = aiPlayers.some(p => p.id === latestEvent.playerId);
            if (isFromBot) {
                // If the latest emoji was from a bot, give other bots a chance to react
                aiPlayers.forEach(bot => {
                    if (bot.id === latestEvent.playerId) return; // don't react to self

                    // Higher chance to herd if it's a troll/reactionary context
                    if (Math.random() < 0.3) {
                        const emoji = getContextualEmojiResponse(latestEvent.emoji, bot.id); // This already checks traits inside
                        if (emoji) {
                            schedule(bot.id, emoji, 800 + Math.random() * 2000);
                        }
                    }
                });
            }
        }

        const dealer = currentPlayers.find(p => p.isDealer);

        // === BETTING: maybe one bot greets or yawns ===
        if (gamePhase === 'BETTING') {
            const bot = aiPlayers[Math.floor(Math.random() * aiPlayers.length)];
            const emoji = tryBotEmoji(bot.id, 'waiting');
            if (emoji) schedule(bot.id, emoji, 1500 + Math.random() * 3000);
        }
        // === DEALING: one random bot reacts to suspense ===
        else if (gamePhase === 'DEALING') {
            const bot = aiPlayers[Math.floor(Math.random() * aiPlayers.length)];
            const emoji = tryBotEmoji(bot.id, 'dealing');
            if (emoji) schedule(bot.id, emoji, 800 + Math.random() * 2000);
        }
        // === PLAYER_ACTION: bots react to own hand + social ===
        else if (gamePhase === 'PLAYER_ACTION') {
            // Each bot reacts to their OWN hand
            aiPlayers.forEach(bot => {
                if (bot.hasActed) return;
                let ctx: EmojiContext;
                if (bot.hasPok) ctx = 'my_pok';
                else if (bot.score < 4) ctx = 'my_bad_hand';
                else if (bot.score <= 7) ctx = 'my_ok_hand';
                else ctx = 'staying';

                const emoji = tryBotEmoji(bot.id, ctx);
                if (emoji) schedule(bot.id, emoji, 300 + Math.random() * 1000);
            });

            // Social: other bots react to someone getting Pok
            const pokPlayers = currentPlayers.filter(p => p.hasPok);
            if (pokPlayers.length > 0) {
                aiPlayers.forEach(bot => {
                    if (bot.hasPok) return; // skip the one who got it
                    const emoji = trySocialReaction(bot.id, 'see_pok');
                    if (emoji) schedule(bot.id, emoji, 800 + Math.random() * 1500);
                });
            }

            // Active bot reacts to drawing/staying decision
            const currentBot = currentPlayers[activePlayerIndex];
            if (currentBot && !currentBot.isHuman && !currentBot.hasActed) {
                const ctx: EmojiContext = currentBot.score <= 5 ? 'drawing' : 'staying';
                const emoji = tryBotEmoji(currentBot.id, ctx);
                if (emoji) schedule(currentBot.id, emoji, 400 + Math.random() * 600);
            }
        }
        // === AI_ACTION: dealer reacts ===
        else if (gamePhase === 'AI_ACTION') {
            if (dealer && !dealer.isHuman) {
                const ctx: EmojiContext = dealer.score >= 7 ? 'dealer_strong' : 'dealer_weak';
                const emoji = tryBotEmoji(dealer.id, ctx);
                if (emoji) schedule(dealer.id, emoji, 800 + Math.random() * 1000);
            }
        }
        // === ROUND_END: bots react + mood update ===
        else if (gamePhase === 'ROUND_END') {
            aiPlayers.forEach(bot => {
                // Update mood memory for next round
                const result = bot.result === 'win' ? 'win' : bot.result === 'lose' ? 'lose' : 'draw';
                updateMood(bot.id, result as 'win' | 'lose' | 'draw');

                // React to outcome
                const delay = 1000 + Math.random() * 2500;
                let ctx: EmojiContext;
                if (bot.result === 'win') ctx = 'round_win';
                else if (bot.result === 'lose') ctx = 'round_loss';
                else ctx = 'round_ok';

                const emoji = tryBotEmoji(bot.id, ctx);
                if (emoji) schedule(bot.id, emoji, delay);
            });
        }
    }, [gamePhase, activePlayerIndex, isSpectating, scheduleTimeout]);

    if (!config) return null;
    return (
        <>
            <PlayingTable config={config} local={humanPlayer} active={players[activePlayerIndex]} players={activePlayers}
                phase={gamePhase} reveal={showCards} spectator={isSpectating} confirmed={humanBetConfirmed}
                myTurn={!!isHumanTurn} canDeal={!aiBettingInProgress} roomLabel={'ตาที่ ' + round}
                onBet={handleBetSelect} onConfirm={handleBetConfirm} onDraw={playerDraw} onStay={playerStay}
                onExit={handleExit} onReact={() => setShowEmojiPicker(true)} emojiEvents={emojiEvents} />
            <EmojiPicker isOpen={showEmojiPicker} onClose={() => setShowEmojiPicker(false)} onSelect={handleSendEmoji} />
            {showExitConfirm && <LeaveDialog cost={exitCost} close={() => setShowExitConfirm(false)} leave={() => {
                if (exitCost > 0) addChips(-exitCost);
                resetGame();
            }} />}
        </>
    );
}
