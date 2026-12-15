import { memo } from 'react';
import { roomSceneAsset, type RoomCategory } from '../utils/gameArt';
import { Pip } from './PlayingPieces';
import './GameScene.css';

export const GameScene = memo(function GameScene({ category, lobby }: { category?: RoomCategory; lobby: boolean }) {
    return (
        <div className={lobby ? 'game-scene salon' : 'game-scene hall'} aria-hidden="true">
            {!lobby && category && <img src={roomSceneAsset(category)} alt="" draggable={false} />}
            {lobby && <div className="inlay">{[0, 1, 2, 3].map(i => <i key={i} />)}</div>}
        </div>
    );
});

export const TableArtwork = memo(function TableArtwork({ category = 'STANDARD' }: { category?: RoomCategory }) {
    return <div className={`table-artwork table-artwork--${category.toLowerCase()}`} aria-hidden="true">
        <div className="baize"><div className="table-stamp"><Pip /><span>POK DENG</span></div></div>
    </div>;
});
