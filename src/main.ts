import './fonts.css';
import { GameApp } from './game/GameApp';

const host = document.getElementById('app');
if (!host) {
    throw new Error('#app element missing');
}

const game = new GameApp(host);
void game.init();
