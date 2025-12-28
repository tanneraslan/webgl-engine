import { Material } from "./Material";
import { Mesh } from "./Mesh";
import { Renderer } from "./Renderer";
import { Shader } from "./Shader";
import { Texture, TextureType } from "./Texture";
import FullscreenQuad from "./FullscreenQuad";

class FrameTexture {
  public fbo: WebGLFramebuffer;
  public texture: Texture;
  public depthTexture?: Texture;

  private renderer: Renderer;
  private gl: WebGLRenderingContext;

  constructor(
    gl: WebGLRenderingContext,
    renderer: Renderer,
    createDepthTexture: boolean,
  ) {
    this.gl = gl;
    this.fbo = gl.createFramebuffer()!;
    this.texture = new Texture(gl, TextureType.Texture2D);
    this.renderer = renderer;

    if (createDepthTexture) {
      this.depthTexture = new Texture(gl, TextureType.Texture2D);
    }

    this.onResize();
  }

  public onResize(): void {
    const gl = this.gl;
    const width = this.renderer.getWidth();
    const height = this.renderer.getHeight();

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);

    this.texture.load2DBlank(
      width,
      height,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      gl.LINEAR,
    );
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      this.texture.getWebGLTexture(),
      0,
    );

    if (this.depthTexture) {
      this.depthTexture.load2DBlank(
        width,
        height,
        gl.DEPTH_COMPONENT,
        gl.UNSIGNED_INT,
        gl.NEAREST,
      );
      gl.bindTexture(gl.TEXTURE_2D, this.depthTexture.getWebGLTexture());
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.DEPTH_ATTACHMENT,
        gl.TEXTURE_2D,
        this.depthTexture.getWebGLTexture(),
        0,
      );
    }

    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      console.error("FBO resize failed: Framebuffer not complete!");
    }

    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
}

export class PostProcessingPass extends Material {
  public priority: number;

  constructor(shader: Shader, priority: number) {
    super(shader);

    this.priority = priority;
  }
}

export class PostProcessor {
  private gl: WebGLRenderingContext;

  private quadMesh: FullscreenQuad;
  private renderer: Renderer;
  private sceneTexture: FrameTexture;
  private frameTexture1: FrameTexture;
  private frameTexture2: FrameTexture;

  private effectMaterials: PostProcessingPass[] = [];
  private pendingEffects: PostProcessingPass[] = [];

  constructor(gl: WebGLRenderingContext, renderer: Renderer) {
    this.gl = gl;
    this.sceneTexture = new FrameTexture(gl, renderer, true);
    this.frameTexture1 = new FrameTexture(gl, renderer, false);
    this.frameTexture2 = new FrameTexture(gl, renderer, false);

    this.renderer = renderer;
    this.quadMesh = new FullscreenQuad();
  }

  public addPostProcessing(pass: PostProcessingPass) {
    this.pendingEffects.push(pass);
  }

  public onResize(): void {
    this.sceneTexture.onResize();
    this.frameTexture1.onResize();
    this.frameTexture2.onResize();
  }
  public applyPostProcess(time: number) {
    if (this.pendingEffects.length > 0) {
      this.effectMaterials.push(...this.pendingEffects);
      this.pendingEffects = [];
      this.effectMaterials.sort(
        (a: PostProcessingPass, b: PostProcessingPass) => {
          return b.priority - a.priority;
        },
      );
    }

    if (this.effectMaterials.length <= 0) {
      return;
    }

    const gl = this.gl;

    for (let i = 0; i < this.effectMaterials.length; ++i) {
      const mat = this.effectMaterials[i];

      const isEven = i % 2 === 0;
      const isFinalPass = i === this.effectMaterials.length - 1;
      const isFirstPass = i === 0;

      const read = isFirstPass
        ? this.sceneTexture
        : isEven
          ? this.frameTexture1
          : this.frameTexture2;
      const write = isEven ? this.frameTexture2 : this.frameTexture1;

      this.renderer.setRenderTarget(isFinalPass ? null : write.fbo);
      gl.viewport(0, 0, this.renderer.getWidth(), this.renderer.getHeight());
      gl.disable(gl.DEPTH_TEST);

      if (isFinalPass) {
        gl.clearColor(0.0, 0.0, 0.0, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }

      mat.setUniform("u_SceneTexture", read.texture);
      mat.setUniform("u_DepthTexture", this.sceneTexture.depthTexture!);

      this.renderer.submit({
        mesh: this.quadMesh,
        material: mat,
      });

      this.renderer.render(time);
    }
  }

  public getRenderTargetForScene(): WebGLFramebuffer | null {
    return this.effectMaterials.length + this.pendingEffects.length > 0
      ? this.sceneTexture.fbo
      : null;
  }
}
