import { RunService } from "./RunService";

export type Position2D = {
    x: number;
    y: number;
};

export class Input {
    private pressedKeys: Set<KeyboardEvent["key"]>;
    private mousePosition: Position2D;
    private mouseDelta: Position2D;
    private isPointerLocked: boolean;

    constructor() {
        this.pressedKeys = new Set();
        this.mousePosition = {x: 0, y: 0};
        this.mouseDelta = {x: 0, y: 0};
        this.isPointerLocked = false;

        RunService.bind(this.update.bind(this), 0);
    }

    public onKeyDown(event: KeyboardEvent) {
        this.pressedKeys.add(event.key);
    }

    public onKeyUp(event: KeyboardEvent) {
        this.pressedKeys.delete(event.key);
    }

    public onMouseMove(event: MouseEvent): void {
        this.mousePosition = {
            x: event.clientX,
            y: event.clientY
        }

        if (!this.isPointerLocked) return;

        this.mouseDelta = {
            x: this.mouseDelta.x + event.movementX,
            y: this.mouseDelta.y + event.movementY
        };
    }

    public onPointerLockChange(): void {
        this.isPointerLocked = document.pointerLockElement === document.body;
    }

    public requestPointerLock(): void {
        document.body.requestPointerLock();
    }

    public releasePointerLock(): void {
        document.exitPointerLock();
    }

    public isKeyPressed(key: KeyboardEvent["key"]) {
        return this.pressedKeys.has(key);
    }

    public getMousePosition(): Position2D {
        return this.mousePosition;
    }

    public getMouseDelta(): Position2D {
        return this.mouseDelta;
    }

    private update(dt: number): void {
        this.mouseDelta = {x: 0, y: 0};
    }
}

export const InputService = new Input();
