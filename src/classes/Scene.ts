import { Renderer } from "./Renderer";
import { RunService } from "../services/RunService";
import { PostProcessor } from "./PostProcessor";
import Camera from "./Camera";

export class Scene {
    public camera: Camera;
    public renderer: Renderer;
    public postProcessor: PostProcessor;
    private gl: WebGLRenderingContext;
    private lastFrameMS: number = 0;
    private running: boolean = false;
    private canvas: HTMLCanvasElement;

    constructor(gl: WebGLRenderingContext, canvas: HTMLCanvasElement, camera: Camera) {
        this.gl = gl;
        this.camera = camera;
        this.canvas = canvas;
        this.renderer = new Renderer(gl, canvas.width, canvas.height, this.camera);
        this.postProcessor = new PostProcessor(gl, this.renderer);
    }

    private update(time: number) {
        const dt = (time - this.lastFrameMS)/ 1000;
        this.lastFrameMS = time;

        RunService.update(dt);

        if (this.canvas.width != this.renderer.getWidth() || this.canvas.height != this.renderer.getHeight()) {
            this.renderer.updateDimensions(this.canvas.width, this.canvas.height);
            this.postProcessor.onResize();
        }

        this.renderer.setRenderTarget(this.postProcessor.getRenderTargetForScene());

        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        this.gl.clearColor(0, 0, 0, 1);
        this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);
        this.gl.cullFace(this.gl.BACK);
        this.gl.enable(this.gl.DEPTH_TEST);

        this.renderer.render(time);
        this.postProcessor.applyPostProcess(time);
    }

    public startRenderLoop(): void {
        if (this.running) return;
        this.running = true;

        const loop = (time: number) => {
            if (!this.running) return;

            this.update(time);

            requestAnimationFrame(loop);
        }

        const setInitTime = (time: number) => {
            this.lastFrameMS = time;

            requestAnimationFrame(loop);
        }

        requestAnimationFrame(setInitTime);
    }

    public stopRenderLoop() {
        this.running = false;
    }

    public setCamera(camera: Camera) {
        this.camera = camera;
        this.renderer.setCamera(this.camera)
    }
}
