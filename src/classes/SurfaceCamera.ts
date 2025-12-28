import { type Position2D, InputService } from "../services/InputService";
import { RunService } from "../services/RunService";
import Camera from "./Camera";
import { Planet } from "./Planet";

// this was so friggin painful to write...
// and it doesn't even work well
export class SurfaceCamera implements Camera {
    static readonly WALK_SPEED      = 0.05;
    static readonly RUN_MULTIPLIER  = 2.0;

    static readonly MAX_ANGLE_Y     = 40;
    static readonly MIN_ANGLE_Y     = -40;
    static readonly SENSITIVITY     = 2.5;
    static readonly Z_NEAR          = 0.01;
    static readonly Z_FAR           = 500.0;

    private readonly planet: Planet;

    private enabled: boolean;

    private angle: Position2D;
    private verticalFOV: number = 55;

    private position: Vector3 = new Vector3();
    private spherePosition: Vector3 = new Vector3();
    private forward: Vector3 = new Vector3();
    private right: Vector3 = new Vector3();
    private Up: Vector3 = new Vector3();

    constructor(planet: Planet, initialposition: Vector3 = new Vector3(1, 0, 0), isEnabled: boolean = true) {
        this.planet = planet;
        this.enabled = isEnabled;
        this.spherePosition = initialposition.normalize();
        this.position = this.planet.getTerrainPosAtPos(this.spherePosition);
        this.angle = {x: 0, y: 0};

        this.updateVectors();

        RunService.bind(this.update.bind(this), 100);
    }

    public getViewMatrix(): Matrix4 {
        return new Matrix4().setLookAt(this.position, this.position.add(this.forward), this.Up);
    }

    public getProjectionMatrix(width: number, height: number): Matrix4 {
        return new Matrix4().setPerspective(this.verticalFOV, width / height, SurfaceCamera.Z_NEAR, SurfaceCamera.Z_FAR);
    }

    public getPosition(): Vector3 {
        return this.position;
    }

    public setPosition(pos: Vector3): void {
        this.spherePosition = pos.normalize();
        this.position = this.planet.getTerrainPosAtPos(this.spherePosition);
    }

    public setEnabled(enabled: boolean): void {
        this.enabled = enabled;
    }

    public isEnabled(): boolean {
        return this.enabled;
    }

    private updateVectors(): void {
        const planetPos = new Vector3(
            this.planet.sphere.transform.elements[12],
            this.planet.sphere.transform.elements[13],
            this.planet.sphere.transform.elements[14],
        );

        const planetUp = this.position.add(planetPos.scaled(-1)).normalize();
        this.Up = planetUp;

        let initialQ = new Quaternion().setFromAxisAngle(planetUp, 0.0);
        let initialReference = (initialQ.multiplyVector3(new Vector3(1, 0, 0)).add(initialQ.multiplyVector3(new Vector3(-1, 0, 0)).scaled(-1))).normalize()

        const rotationAxis = initialReference.cross(planetUp).normalize();
        const rotationAngle = Math.acos(initialReference.dot(planetUp));

        const basisAlignmentQ = new Quaternion().setFromAxisAngle(rotationAxis, rotationAngle * (180 / Math.PI));

        const yawQ = new Quaternion().setFromAxisAngle(planetUp, this.angle.x);

        let initialForward = new Vector3(0, 0, -1);
        initialForward = basisAlignmentQ.multiplyVector3(initialForward).normalize();
        this.forward = yawQ.multiplyVector3(initialForward).normalize();

        this.right = this.forward.cross(planetUp).normalize();
        const pitchQ = new Quaternion().setFromAxisAngle(this.right, this.angle.y);

        this.forward = pitchQ.multiplyVector3(this.forward).normalize();
        this.Up = pitchQ.multiplyVector3(this.Up).normalize();

        this.right = this.forward.cross(this.Up).normalize();
        this.Up = this.right.cross(this.forward).normalize();
    }


    private update(dt: number): void {
        if (!this.enabled) {
            return;
        }

        const delta = InputService.getMouseDelta();

        this.angle = {
            x: this.angle.x - delta.x * SurfaceCamera.SENSITIVITY * dt,
            y: Math.max(Math.min(
                this.angle.y - delta.y * SurfaceCamera.SENSITIVITY * dt,
            SurfaceCamera.MAX_ANGLE_Y), SurfaceCamera.MIN_ANGLE_Y)
        }

        this.updateVectors();

        const moveSpeed = InputService.isKeyPressed('Shift') ? SurfaceCamera.RUN_MULTIPLIER * SurfaceCamera.WALK_SPEED * dt : SurfaceCamera.WALK_SPEED * dt;

        const planetPos = new Vector3(
            this.planet.sphere.transform.elements[12],
            this.planet.sphere.transform.elements[13],
            this.planet.sphere.transform.elements[14],
        );
        const planetNormal = this.position.add(planetPos.scaled(-1)).normalize();
        const forwardDotNormal = this.forward.dot(planetNormal);
        let tangentForward = this.forward.add(planetNormal.scaled(-forwardDotNormal));

        if (tangentForward.magnitude() < 0.001) {
            tangentForward = this.right.cross(planetNormal).normalize();
        } else {
            tangentForward.normalize();
        }

        let movementDelta = new Vector3(0, 0, 0);

        if (InputService.isKeyPressed('w')) movementDelta = movementDelta.add(tangentForward.scaled(moveSpeed));
        if (InputService.isKeyPressed('s')) movementDelta = movementDelta.add(tangentForward.scaled(-moveSpeed));

        if (InputService.isKeyPressed('d')) movementDelta = movementDelta.add(this.right.scaled(moveSpeed));
        if (InputService.isKeyPressed('a')) movementDelta = movementDelta.add(this.right.scaled(-moveSpeed));

        this.spherePosition = this.spherePosition.add(movementDelta);
        this.spherePosition = this.spherePosition.normalize();

        this.position = this.planet.getTerrainPosAtPos(this.spherePosition).scaled(1.01);

        if (InputService.isKeyPressed('f')) InputService.requestPointerLock();
        if (InputService.isKeyPressed('g')) InputService.releasePointerLock();
    }
}
