import { Container, Graphics } from 'pixi.js';
import type { Text } from 'pixi.js';
import { ASSETS, COLORS, GAME_HEIGHT, SCREENS, SCREEN_CENTER } from '../config';
import { createColorBackground, createTextureBackground } from '../core/display/Background';
import { createLabel } from '../core/display/Label';
import { verticalSlack } from '../core/responsive/layout';
import type { ViewportMetrics } from '../core/responsive/Responsive';
import type { Screen, ScreenContext } from '../core/screens/Screen';

/** The possible results a round can hand over to this screen. */
export type RoundOutcome = 'win' | 'lose' | 'draw';

/** Data carried across a game → GameOver transition. */
export interface GameOverParams {
    outcome: RoundOutcome;
}

const VERDICTS: Record<RoundOutcome, string> = {
    win: 'You win!',
    lose: 'AI wins',
    draw: "It's a draw",
};

/**
 * Result layout at the design aspect. `layout()` slides the title up and the
 * buttons down by the vertical slack, spreading the screen over the visible
 * area on tall viewports. The verdict stays centered.
 */
const TITLE_BASE_Y = SCREEN_CENTER.y - 100;
const PLAY_AGAIN_BASE_Y = SCREEN_CENTER.y + 110;
const MENU_BASE_Y = SCREEN_CENTER.y + 200;

export class GameOverScreen implements Screen<GameOverParams> {
    private title: Text | null = null;
    private playAgainButton: Container | null = null;
    private menuButton: Container | null = null;

    init(context: ScreenContext, params: GameOverParams): void {
        const { world, ui, assets, screens, responsive } = context;

        world.addChild(createColorBackground(COLORS.gameOver, responsive));
        world.addChild(createTextureBackground(assets.texture(ASSETS.background), responsive, 0.5));

        this.title = createLabel('Game Over', { fontSize: 64 });
        this.title.anchor.set(0.5);
        this.title.position.set(SCREEN_CENTER.x, TITLE_BASE_Y);
        ui.addChild(this.title);

        // The outcome, handed over by the previous screen via `start()`.
        const verdict = createLabel(VERDICTS[params.outcome], { fontSize: 44 });
        verdict.anchor.set(0.5);
        verdict.position.set(SCREEN_CENTER.x, SCREEN_CENTER.y);
        ui.addChild(verdict);

        this.playAgainButton = this.createButton('Play Again', PLAY_AGAIN_BASE_Y, () => {
            void screens.start(SCREENS.Game);
        });
        this.menuButton = this.createButton('Menu', MENU_BASE_Y, () => {
            void screens.start(SCREENS.MainMenu);
        });
        ui.addChild(this.playAgainButton, this.menuButton);

        this.layout(responsive.viewport);
    }

    onResize(viewport: ViewportMetrics): void {
        this.layout(viewport);
    }

    destroy(): void {
        this.title = null;
        this.playAgainButton = null;
        this.menuButton = null;
    }

    /** Spread the title and buttons into the vertical letterbox margins. */
    private layout(viewport: ViewportMetrics): void {
        const slack = verticalSlack(viewport.visible, GAME_HEIGHT);

        if (this.title) this.title.y = TITLE_BASE_Y - slack;
        if (this.playAgainButton) this.playAgainButton.y = PLAY_AGAIN_BASE_Y + slack;
        if (this.menuButton) this.menuButton.y = MENU_BASE_Y + slack;
    }

    /** A small tappable button, matching the template's rounded-pill style. */
    private createButton(text: string, y: number, onTap: () => void): Container {
        const button = new Container();
        button.eventMode = 'static';
        button.cursor = 'pointer';
        button.position.set(SCREEN_CENTER.x, y);

        const background = new Graphics()
            .roundRect(-140, -32, 280, 64, 16)
            .fill(COLORS.boardLine)
            .stroke({ width: 3, color: COLORS.white });

        const label = createLabel(text, {
            fontSize: 28,
            fill: COLORS.white,
            stroke: { color: COLORS.black, width: 3 },
        });
        label.anchor.set(0.5);

        button.addChild(background, label);
        button.on('pointerdown', onTap);
        return button;
    }
}
