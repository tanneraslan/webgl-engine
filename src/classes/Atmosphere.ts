import { PostProcessingPass } from "./PostProcessor";
import { Shader } from "./Shader";
import { Material } from "./Material";
import { Renderer } from "./Renderer";
import { TextureType, Texture } from "./Texture";
import FullscreenQuad from "./FullscreenQuad";

export type AtmosphereParameters = {
  radius: number;
  scale: number;
  planetRadius: number;
  planetCenter: Vector3;
  oceanRadius: number;
  densityFalloff: number;
  densityScale: number;
  lookupTextureSize: number;
  scatteringStrength: number;
  scatteringWavelengthRed: number;
  scatteringWavelengthGreen: number;
  scatteringWavelengthBlue: number;
};

class OpticalDepthLookupGenerator {
  quadMesh: FullscreenQuad;
  textureSize: number;
  renderer: Renderer;
  opticalDepthTexture: Texture;
  fbo: WebGLFramebuffer;

  isGenerated: boolean = false;

  shader?: Shader;
  material?: Material;

  constructor(gl: WebGLRenderingContext, textureSize: number) {
    const floatTexExt = gl.getExtension("OES_texture_float");
    const floatFBOExt = gl.getExtension("WEBGL_color_buffer_float");
    const floatLinearExt = gl.getExtension("OES_texture_float_linear");

    if (!floatTexExt || !floatFBOExt) {
      throw new Error(
        "Cannot generate optical depth lookup texture: Missing required float extensions (OES_texture_float/WEBGL_color_buffer_float).",
      );
    }

    this.textureSize = textureSize;
    this.renderer = new Renderer(gl, textureSize, textureSize);

    this.quadMesh = new FullscreenQuad();

    this.opticalDepthTexture = new Texture(gl, TextureType.Texture2D);
    this.opticalDepthTexture.load2DBlank(
      textureSize,
      textureSize,
      gl.RGBA,
      gl.FLOAT,
      floatLinearExt ? gl.LINEAR : gl.NEAREST,
    );

    this.fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      this.opticalDepthTexture.getWebGLTexture(),
      0,
    );

    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error(
        "FBO is not complete! Status: " +
          gl.checkFramebufferStatus(gl.FRAMEBUFFER),
      );
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  public async loadShaders(
    gl: WebGLRenderingContext,
    vert: string,
    frag: string,
  ) {
    const shader = await Shader.fromFiles(gl, vert, frag);

    if (!shader) {
      throw new Error("Failed to load heightmap generator shaders");
    }

    this.shader = shader;
    this.material = new Material(shader);
  }

  public generate(gl: WebGLRenderingContext, params: AtmosphereParameters) {
    if (!this.shader || !this.material) {
      throw new Error("Shaders have not been loaded");
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.textureSize, this.textureSize);
    gl.clearColor(0.0, 0.0, 0.0, 0.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    this.material.setUniform("u_Radius", params.radius / params.planetRadius);
    this.material.setUniform("u_DensityFalloff", params.densityFalloff);

    this.renderer.submit({
      mesh: this.quadMesh,
      material: this.material,
    });

    this.renderer.updateDimensions(this.textureSize, this.textureSize);
    this.renderer.render(0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.isGenerated = true;
  }
}

export class Atmosphere extends PostProcessingPass {
  generator: OpticalDepthLookupGenerator;

  constructor(shader: Shader, generator: OpticalDepthLookupGenerator) {
    super(shader, 1);
    this.generator = generator;
  }

  public updateParameters(
    gl: WebGLRenderingContext,
    params: AtmosphereParameters,
  ) {
    const scatteringWavelengths = new Vector3(
      Math.pow(400 / params.scatteringWavelengthRed, 4) *
        params.scatteringStrength,
      Math.pow(400 / params.scatteringWavelengthGreen, 4) *
        params.scatteringStrength,
      Math.pow(400 / params.scatteringWavelengthBlue, 4) *
        params.scatteringStrength,
    );

    this.setUniform("u_Radius", params.radius * params.scale);
    this.setUniform("u_PlanetRadius", params.planetRadius * params.scale);
    this.setUniform("u_DensityFalloff", params.densityFalloff);
    this.setUniform("u_DensityScale", params.densityScale);
    this.setUniform("u_ScatteringCoefficients", scatteringWavelengths.elements);
    this.setUniform("u_OceanRadius", params.oceanRadius * params.scale);

    this.generator.generate(gl, params);

    this.setUniform("u_OpticalDepthLookup", this.generator.opticalDepthTexture);
  }

  public static async initialize(
    gl: WebGLRenderingContext,
    params: AtmosphereParameters,
  ) {
    const shader = await Shader.fromFiles(
      gl,
      "./src/shaders/atmosphere/vert.glsl",
      "./src/shaders/atmosphere/frag.glsl",
    );

    if (!shader) {
      throw new Error("Failed to load atmosphere shader");
    }

    const generator = new OpticalDepthLookupGenerator(
      gl,
      params.lookupTextureSize,
    );

    await generator.loadShaders(
      gl,
      "./src/shaders/atmosphere/prepass/vert.glsl",
      "./src/shaders/atmosphere/prepass/frag.glsl",
    );

    const atmosphere = new Atmosphere(shader, generator);
    atmosphere.updateParameters(gl, params);

    return atmosphere;
  }
}
