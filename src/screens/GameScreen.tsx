import { useEffect } from 'react';
import GameTable from '../components/GameTable';
import { BGM } from '../utils/sound';
import { useGameStore } from '../store/useGameStore';

export default function GameScreen() {
    const config = useGameStore(s => s.config);

    useEffect(() => {
        if (config?.room?.category) {
            BGM.play(config.room.category);
        }
        return () => { BGM.stop(); };
    }, [config?.room?.category]);

    return <GameTable />;
}
