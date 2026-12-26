/** Coin motion: thrown up, bouncing on the street, then lying still. No Pixi. */

export interface Coin {
    x: number;
    y: number;
    /** Velocity in design px per second. */
    vx: number;
    vy: number;
    /** Where it lands: a little different per coin, so the pile has depth. */
    readonly floor: number;
    /** Turn of the spin, in radians. Stops with the coin. */
    spin: number;
    /** Milliseconds left before it vanishes. */
    life: number;
    resting: boolean;
}

export interface CoinRules {
    readonly gravity: number;
    /** Share of the speed kept by each bounce, 0..1. */
    readonly bounce: number;
    /** Landing slower than this, in px/s, it stays down. */
    readonly settleSpeed: number;
    /** Radians per ms. */
    readonly spinRate: number;
}

/** Advance every coin by `dt` ms, dropping the ones that ran out. */
export function stepCoins(coins: Coin[], dt: number, rules: CoinRules): void {
    const seconds = dt / 1000;

    for (let i = coins.length - 1; i >= 0; i--) {
        const coin = coins[i];
        coin.life -= dt;
        if (coin.life <= 0) {
            coins.splice(i, 1);
            continue;
        }
        if (coin.resting) continue;

        coin.vy += rules.gravity * seconds;
        coin.x += coin.vx * seconds;
        coin.y += coin.vy * seconds;
        coin.spin += rules.spinRate * dt;

        if (coin.y < coin.floor || coin.vy < 0) continue;
        coin.y = coin.floor;
        coin.resting = coin.vy < rules.settleSpeed;
        coin.vy *= -rules.bounce;
        coin.vx *= rules.bounce;
    }
}
