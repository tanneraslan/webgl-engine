export {};

declare global {
    function structuredClone<T>(value: T): T;

    //cuon-utils-cs351.js
    function initShaders(gl: WebGLRenderingContext, vshader: string, fshader: string): WebGLProgram | false;
    function createProgram(gl: WebGLRenderingContext, vshader: string, fshader: string): WebGLProgram | null;
    function loadShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null;
    function getWebGLContext(canvas: HTMLCanvasElement, opt_debug?: boolean): WebGLRenderingContext | null;

    function readObjFile(
        objstring: string,
        positions: number[],
        normals?: number[],
        texcoords?: number[]
    ): number;

    function readObjFileByGroup(
        objstring: string,
        positions: Record<string, number[]>,
        normals?: Record<string, number[]>,
        texcoords?: Record<string, number[]>
    ): number;

    type ObjGroup = {
        positions: number[];
        texcoords: number[];
        normals: number[];
        indices: number[];
        tangents: number[];
    }

    function readObjIndexed(objstring: string, shouldComputeTangents?: boolean): ObjGroup;

    function readObjIndexedByGroup(objString: string, shouldComputeTangents?: boolean): Record<string, ObjGroup>

    //cuon-algebra-cs351.js
    function floatNearlyEqual(num1: number, num2: number, tolerance?: number): boolean;

    function isProbablyMatrix4(obj: any): obj is Matrix4;
    function isProbablyVector3(obj: any): obj is Vector3;
    function isProbablyVector4(obj: any): obj is Vector4;
    function isProbablyQuaternion(obj: any): obj is Quaternion;

    class Matrix4 {
        elements: Float32Array;
        constructor(opt_src?: ArrayLike<number> | Matrix4);

        nearlyEquals(other: Matrix4, tolerance?: number): boolean;
        toString(size?: number): string;

        setIdentity(): this;
        set(src: Matrix4): this;

        multiply(other: Matrix4): this;
        multiplyLeft(other: Matrix4): this;

        multiplyVector3(vec: Vector3): Vector3;
        multiplyVector4(vec: Vector4): Vector4;

        determinant(): number;
        transpose(): this;

        setInverseOf(other: Matrix4): this;
        invert(): this;

        setScale(x: number, y: number, z: number): this;
        scale(x: number, y: number, z: number): this;

        setTranslate(x: number, y: number, z: number): this;
        translate(x: number, y: number, z: number): this;

        setRotate(angle: number, x: number, y: number, z: number): this;
        rotate(angle: number, x: number, y: number, z: number): this;

        setOrtho(left: number, right: number, bottom: number, top: number, near: number, far: number): this;
        ortho(left: number, right: number, bottom: number, top: number, near: number, far: number): this;

        setFrustum(left: number, right: number, bottom: number, top: number, near: number, far: number): this;
        frustum(left: number, right: number, bottom: number, top: number, near: number, far: number): this;

        setPerspective(fovy: number, aspect: number, near: number, far: number): this;
        perspective(fovy: number, aspect: number, near: number, far: number): this;

        setLookAt(eye: Vector3, target: Vector3, up: Vector3): this;
        lookAt(eye: Vector3, center: Vector3, up: Vector3): this;

        dropShadow(plane: [number, number, number, number] | Float32Array, light: Vector4): this;
        dropShadowDirectionally(norm: Vector3, plane: Vector3, light: Vector3): this;

        setFromQuatXYZW(qx: number, qy: number, qz: number, qw: number): this;
        setFromQuaternion(q: Quaternion): this;

        printMe(opt_src?: string): void;
    }

    class Vector3 {
        elements: Float32Array;
        constructor(opt_src?: ArrayLike<number> | Vector3 | number, y?: number, z?: number);

        nearlyEquals(other: Vector3, tolerance?: number): boolean;
        toString(size?: number): string;

        magnitude(): number;
        normalize(): this;

        scaled(amount: number): Vector3;
        add(other: Vector3): Vector3;

        dot(other: Vector3): number;
        cross(other: Vector3): Vector3;

        printMe(opt_src?: string): void;
    }

    class Vector4 {
        elements: Float32Array;
        constructor(opt_src?: ArrayLike<number> | Vector3 | Vector4 | number, y?: number, z?: number, w?: number);

        nearlyEquals(other: Vector4, tolerance?: number): boolean;
        toString(size?: number): string;

        magnitude(): number;
        normalize(): this;

        scaled(amount: number): Vector4;
        add(other: Vector4): Vector4;

        dot(other: Vector4, suppress_warning?: boolean): number;
        printMe(opt_src?: string): void;
    }

    class Quaternion {
        x: number;
        y: number;
        z: number;
        w: number;

        constructor(opt_src?: ArrayLike<number> | Quaternion | number, y?: number, z?: number, w?: number);

        nearlyEquals(other: Quaternion, tolerance?: number): boolean;
        toString(size?: number): string;

        set(x: number, y: number, z: number, w: number): this;
        setCopy(other: Quaternion): this;
        clear(): void;

        calculateW(): this;
        inverse(): this;
        length(): number;
        normalize(): this;

        multiply(other: Quaternion): Quaternion;

        setFromAxisAngle(axis: Vector3, angleDeg: number): this;
        setFromEuler(yawDeg: number, pitchDeg: number, rollDeg: number): this;
        setFromRotationMatrix(m: Matrix4): this;

        multiplyVector3(vec: Vector3): Vector3;

        printMe(): void;

        static slerp(qa: Quaternion, qb: Quaternion, t: number): Quaternion;
    }
}
