export default interface Camera {
    getViewMatrix(): Matrix4;
    getProjectionMatrix(width: number, height: number): Matrix4;
    getPosition(): Vector3;
    setEnabled(enabled: boolean): void;
    isEnabled(): boolean;
}