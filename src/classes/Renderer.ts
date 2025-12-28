import { type InterleavedBufferInfo, Mesh } from "./Mesh";
import { Material } from "./Material";
import Camera from "./Camera";

import { LightingService } from "../services/LightingService";

interface RenderCommand {
    mesh: Mesh;
    material: Material;
}

type MeshData = {
    VertexBuffer: WebGLBuffer;
    ElementBuffer?: WebGLBuffer;
    BufferInfo: InterleavedBufferInfo;
}

export class Renderer {
    private gl: WebGLRenderingContext;
    private commands: RenderCommand[] = [];
    private camera?: Camera;
    private meshCache: Map<Mesh, MeshData> = new Map();
    private width: number;
    private height: number;

    constructor(gl: WebGLRenderingContext, width: number, height: number, camera?: Camera) {
        this.gl = gl;
        this.camera = camera;
        this.width = width;
        this.height = height;
    }

    public setCamera(camera: Camera) {
        this.camera = camera;
    }

    public submit(cmd: RenderCommand) {
        this.commands.push(cmd);
    }

    public setRenderTarget(renderTarget: WebGLFramebuffer | null) {
        this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, renderTarget);
    }

    private ensureMeshBuffer(mesh: Mesh): MeshData {
        const cached = this.meshCache.get(mesh);
        if (cached) return cached;

        const bufferInfo = mesh.calculateInterleavedArray();

        const gl = this.gl;

        const vbo = gl.createBuffer()!;
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, bufferInfo.array, gl.STATIC_DRAW);

        const ebo = mesh.isIndexed ? gl.createBuffer() : undefined;
        if (ebo !== undefined) {
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices!, gl.STATIC_DRAW);
        }

        const data: MeshData = {
            VertexBuffer: vbo,
            ElementBuffer: ebo || undefined,
            BufferInfo: bufferInfo
        }

        this.meshCache.set(mesh, data);

        return data;
    }

    public updateDimensions(width: number, height: number) {
        this.width = width;
        this.height = height;
    }

    public getWidth(): number {
        return this.width;
    }

    public getHeight(): number {
        return this.height;
    }

    public render(t: number) {
        const gl = this.gl;

        const viewPos = this.camera?.getPosition();
        const viewMat = this.camera?.getViewMatrix();
        const projMat = this.camera?.getProjectionMatrix(this.width, this.height);

        const invViewMat = viewMat ? new Matrix4().setInverseOf(viewMat) : undefined;
        const invProjMat = projMat ? new Matrix4().setInverseOf(projMat) : undefined;

        for (const cmd of this.commands) {
            const shader = cmd.material.shader;
            shader.use();

            const worldMat = cmd.mesh.getWorldMatrix();

            const timeRef               = shader.tryGetUniform("u_Time");

            const viewPosRef            = shader.tryGetUniform("u_ViewPos");

            const resolutionRef         = shader.tryGetUniform("u_Resolution");

            const cameraViewRef         = shader.tryGetUniform("u_CameraView");
            const cameraProjRef         = shader.tryGetUniform("u_CameraProjection");
            const cameraInvViewRef      = shader.tryGetUniform("u_InvCameraView");
            const cameraInvProjRef      = shader.tryGetUniform("u_InvCameraProjection");

            const modelRef              = shader.tryGetUniform("u_Model");
            const normalMatrixRef       = shader.tryGetUniform("u_NormalMatrix");

            const sunDirectionRef       = shader.tryGetUniform("u_SunDirection");
            const sunColorRef           = shader.tryGetUniform("u_SunColor");
            const ambientLightRef       = shader.tryGetUniform("u_AmbientLight");

            if (timeRef)                        gl.uniform1f(timeRef, t);

            if (viewPos && viewPosRef)          gl.uniform3fv(viewPosRef, viewPos.elements);
            if (resolutionRef)                  gl.uniform2f(resolutionRef, this.width, this.height);

            if (viewMat && cameraViewRef)       gl.uniformMatrix4fv(cameraViewRef,      false, viewMat.elements);
            if (projMat && cameraProjRef)       gl.uniformMatrix4fv(cameraProjRef,      false, projMat.elements);
            if (invViewMat && cameraInvViewRef) gl.uniformMatrix4fv(cameraInvViewRef,   false, invViewMat.elements);
            if (invProjMat && cameraInvProjRef) gl.uniformMatrix4fv(cameraInvProjRef,   false, invProjMat.elements);
            if (modelRef)                       gl.uniformMatrix4fv(modelRef,           false, worldMat.elements);

            // manual conversion for mat3 (ugly)
            if (normalMatrixRef) {
                const normalMat = new Matrix4().setInverseOf(worldMat).transpose();
                const normalMat3 = new Float32Array([
                    normalMat.elements[0], normalMat.elements[1], normalMat.elements[2],
                    normalMat.elements[4], normalMat.elements[5], normalMat.elements[6],
                    normalMat.elements[8], normalMat.elements[9], normalMat.elements[10]
                ]);
                gl.uniformMatrix3fv(normalMatrixRef, false, normalMat3);
            }

            if (sunDirectionRef)        gl.uniform3fv(sunDirectionRef,  LightingService.sunDirection.elements);
            if (sunColorRef)            gl.uniform3fv(sunColorRef,      LightingService.sunColor.toArray());
            if (ambientLightRef)        gl.uniform3fv(ambientLightRef,  LightingService.ambientLight.toArray());

            const meshData = this.ensureMeshBuffer(cmd.mesh);
            gl.bindBuffer(gl.ARRAY_BUFFER, meshData.VertexBuffer);

            if (meshData.ElementBuffer !== undefined) {
                gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, meshData.ElementBuffer);
            }

            const stride = meshData.BufferInfo.stride;

            const posLoc = gl.getAttribLocation(shader.program, "a_Position");
            gl.enableVertexAttribArray(posLoc);
            gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, stride, meshData.BufferInfo.offsets.position);

            if (meshData.BufferInfo.offsets.normal !== undefined) {
                const normLoc = gl.getAttribLocation(shader.program, "a_Normal");
                if (normLoc !== -1) {
                    gl.enableVertexAttribArray(normLoc);
                    gl.vertexAttribPointer(normLoc, 3, gl.FLOAT, false, stride, meshData.BufferInfo.offsets.normal);
                }
            }

            if (meshData.BufferInfo.offsets.tangent !== undefined) {
                const tanLoc = gl.getAttribLocation(shader.program, "a_Tangent");
                if (tanLoc !== -1) {
                    gl.enableVertexAttribArray(tanLoc);
                    gl.vertexAttribPointer(tanLoc, 4, gl.FLOAT, false, stride, meshData.BufferInfo.offsets.tangent);
                }
            }

            if (meshData.BufferInfo.offsets.uv !== undefined) {
                const uvLoc = gl.getAttribLocation(shader.program, "a_UV");
                if (uvLoc !== -1) {
                    gl.enableVertexAttribArray(uvLoc);
                    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, stride, meshData.BufferInfo.offsets.uv);
                }
            }

            if (cmd.mesh.isDoubleSided) {
                gl.disable(gl.CULL_FACE);
            } else {
                gl.enable(gl.CULL_FACE);
                gl.cullFace(gl.BACK);
            }

            cmd.material.bind(gl);

            if (meshData.ElementBuffer !== undefined) {
                gl.drawElements(cmd.material.drawMode, cmd.mesh.indices!.length, gl.UNSIGNED_INT, 0);
            } else {
                gl.drawArrays(cmd.material.drawMode, 0, cmd.mesh.vertices.length / 3);
            }

            cmd.material.unbind(gl);
        }

        this.commands = [];
        gl.disable(gl.DEPTH_TEST);
    }
}
