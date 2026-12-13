import { SCREENS } from '../config';
import type { ScreenManager } from '../core/screens/ScreenManager';
import { GameplayScreen } from './GameplayScreen';
import { PreloaderScreen } from './PreloaderScreen';

/** Wire every screen the game knows about into the screen manager. */
export function registerScreens(screens: ScreenManager): void {
    screens
        .register(SCREENS.Preloader, () => new PreloaderScreen())
        .register(SCREENS.Gameplay, () => new GameplayScreen());
}
