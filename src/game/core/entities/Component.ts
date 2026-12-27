/**
 * A single piece of per-frame behavior. A screen or effect container owns its
 * components and calls `update(dt)` / `destroy()` itself.
 */
export interface Component {
    /**
     * Called every frame while the owner is active.
     * @param dt Elapsed time in milliseconds since the previous frame.
     */
    update?(dt: number): void;

    /** Release resources when the component or its owner is destroyed. */
    destroy?(): void;
}
