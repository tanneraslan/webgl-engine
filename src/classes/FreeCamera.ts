import { type Position2D, InputService } from "../services/InputService";
import { RunService } from "../services/RunService";
import Camera from "./Camera";
import { Body } from "./Body";

// The approach used in this camera class (storing directional components of camera matrix)
// is based on the approach used in the learnopengl tutorial:
// https://learnopengl.com/Getting-started/Camera

function toRad(n: number): number {
    return n * (Math.PI / 180);
}

type Frustum = {
    left: Vector4,
    right: Vector4,
    bottom: Vector4,
    top: Vector4,
    near: Vector4,
    far: Vector4
}

export class FreeCamera implements Camera {
    // If you let the y angle go past [-45, 45], bad things will happen
    static readonly MAX_ANGLE_Y     = 40;
    static readonly MIN_ANGLE_Y     = -40;
    static readonly SENSITIVITY     = 2.5;
    static readonly MOVEMENT_SPEED  = 3.0;
    static readonly Z_NEAR          = 0.1;
    static readonly Z_FAR           = 500.0;
    static readonly FOCUS_SPEED     = 1.0;

    private readonly worldUp: Vector3;

    private position: Vector3;
    private forward: Vector3 = new Vector3();
    private right: Vector3 = new Vector3();
    private Up: Vector3 = new Vector3();

    private angle: Position2D;
    private verticalFOV: number = 55;

    private enabled: boolean;

    private focusTargets: Body[] = [];
    private focusEnabled = false;
    private focusKeyPressed = false;
    private currentFocusTarget = 0;
    private focusTargetAlpha = 0;

    constructor(initialposition: Vector3 = new Vector3(0, 0, -30), worldUp: Vector3 = new Vector3(0, 1, 0), isEnabled: boolean = true) {
        this.worldUp = worldUp;
        this.position = initialposition;
        this.angle = {x: 0, y: 0};
        this.enabled = isEnabled;

        this.updateVectors();

        RunService.bind(this.update.bind(this), 100);
    }

    public getViewMatrix(): Matrix4 {
        return new Matrix4().setLookAt(this.position, this.position.add(this.forward), this.Up);
    }

    /*
     * from https://stackoverflow.com/questions/12836967/extracting-view-frustum-planes-gribb-hartmann-method
     * 1st answer by ideasman42
    */
    public getFrustum(width: number, height: number): Frustum {
        const mat = this.getProjectionMatrix(width, height).multiply(this.getViewMatrix());
        const ret: Frustum = {
            left: new Vector4(), right: new Vector4(),
            bottom: new Vector4(), top: new Vector4(),
            near: new Vector4(), far: new Vector4()
        }

        for (let i = 0; i < 4; i++) {
            const row = i * 4;
            ret.left.elements[i]   = mat.elements[row + 3] + mat.elements[row + 0];
            ret.right.elements[i]  = mat.elements[row + 3] - mat.elements[row + 0];
            ret.bottom.elements[i] = mat.elements[row + 3] + mat.elements[row + 1];
            ret.top.elements[i]    = mat.elements[row + 3] - mat.elements[row + 1];
            ret.near.elements[i]   = mat.elements[row + 3] + mat.elements[row + 2];
            ret.far.elements[i]    = mat.elements[row + 3] - mat.elements[row + 2];
        }

        return ret;
    }

    public getProjectionMatrix(width: number, height: number): Matrix4 {
        return new Matrix4().setPerspective(this.verticalFOV, width / height, FreeCamera.Z_NEAR, FreeCamera.Z_FAR);
    }

    public getPosition(): Vector3 {
        return this.position;
    }

    public setEnabled(enabled: boolean): void {
        this.enabled = enabled;
    }

    public isEnabled(): boolean {
        return this.enabled;
    }

    public addFocusTarget(target: Body) {
        this.focusTargets.push(target);
    }

    private updateVectors(): void {
        const pitchRad = toRad(this.angle.y);
        const yawRad = toRad(this.angle.x);

        this.forward = new Vector3(
            Math.cos(pitchRad) * Math.sin(yawRad),
            Math.sin(pitchRad),
            Math.cos(pitchRad) * Math.cos(yawRad),
        ).normalize();

        this.right = this.forward.cross(this.worldUp).normalize();
        this.Up = this.right.cross(this.forward).normalize();
    }

    private updateVectorsForFocus(dt: number): void {
        if (this.focusTargets.length <= 0) {
            return;
        }

        // this is probably not the most ideal way to do this

        const target = this.focusTargets[this.currentFocusTarget];

        this.focusTargetAlpha = Math.min(this.focusTargetAlpha + dt * FreeCamera.FOCUS_SPEED, 1.0);

        const cameraMat = this.getViewMatrix();
        const currentQuat = new Quaternion().setFromRotationMatrix(cameraMat);

        const worldMat = target.getWorldMatrix();
        const pos = new Vector3(
            worldMat.elements[12],
            worldMat.elements[13],
            worldMat.elements[14]
        );

        const targetQuat = new Quaternion().setFromRotationMatrix(new Matrix4().setLookAt(this.position, pos, this.worldUp));
        const lerpedQuat = Quaternion.slerp(currentQuat, targetQuat, this.focusTargetAlpha);
        const targetMat = new Matrix4().setFromQuaternion(lerpedQuat);
        const el = targetMat.elements;

        this.forward = new Vector3(-el[2], -el[6], -el[10]);
        this.Up = new Vector3(el[1], el[5], el[9]);
        this.right = new Vector3(el[0], el[4], el[8]);
    }

    private update(dt: number): void {
        if (!this.enabled) {
            return;
        }

        if (!this.focusEnabled) {
             const delta = InputService.getMouseDelta();

            this.angle = {
                x: this.angle.x - delta.x * FreeCamera.SENSITIVITY * dt,
                y: Math.max(Math.min(
                    this.angle.y - delta.y * FreeCamera.SENSITIVITY * dt,
                FreeCamera.MAX_ANGLE_Y), FreeCamera.MIN_ANGLE_Y)
            }

            this.updateVectors();
        } else {
            this.updateVectorsForFocus(dt);
        }


        const speed = InputService.isKeyPressed('Shift') ? 4.0 * FreeCamera.MOVEMENT_SPEED * dt : FreeCamera.MOVEMENT_SPEED * dt;

        if (InputService.isKeyPressed('w')) this.position = this.position.add(this.forward.scaled(speed));
        if (InputService.isKeyPressed('s')) this.position = this.position.add(this.forward.scaled(-speed));
        if (InputService.isKeyPressed('d')) this.position = this.position.add(this.right.scaled(speed));
        if (InputService.isKeyPressed('a')) this.position = this.position.add(this.right.scaled(-speed));
        if (InputService.isKeyPressed('e')) this.position = this.position.add(this.worldUp.scaled(speed));
        if (InputService.isKeyPressed('q')) this.position = this.position.add(this.worldUp.scaled(-speed));
        if (InputService.isKeyPressed('f')) InputService.requestPointerLock();
        if (InputService.isKeyPressed('g')) InputService.releasePointerLock();
        if (InputService.isKeyPressed('r')) {
            if (!this.focusKeyPressed) {
                this.focusKeyPressed = true;
                this.focusEnabled = !this.focusEnabled;
                this.focusTargetAlpha = 0;
            }
        } else {
            this.focusKeyPressed = false;
        }

        if (this.focusEnabled) {
            for (let i = 0; i < this.focusTargets.length; i++) {
                if (InputService.isKeyPressed((i + 1).toString())) {
                    this.currentFocusTarget = i;
                    this.focusTargetAlpha = 0;
                }
            }
        }
    }
}
