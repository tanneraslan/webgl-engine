import { Atmosphere, AtmosphereParameters } from "./Atmosphere";
import { Color3 } from "./Color";
import { PostProcessingPass } from "./PostProcessor";
import { Shader } from "./Shader";
import { Texture, TextureType } from "./Texture";
import { LightingService } from "../services/LightingService";

export type OceanParameters = {
  center: Vector3;
  radius: number;
  scale: number;
  depthCoefficient: number;
  alphaCoefficient: number;
  deepColor: Color3;
  shallowColor: Color3;

  waveStrength: number;
  waveTiling1: number;
  waveTiling2: number;
  waveSpeed1: number;
  waveSpeed2: number;

  fresnelNormalStrength: number;
  fresnelShininess: number;
  fresnelBias: number;
  fresnelStrength: number;

  specularReflectance: Color3;
  specularNormalStrength: number;
  specularShininess: number;
};

export class SphereOcean extends PostProcessingPass {
  private bumpmap: Texture;
  private atmosphere: Atmosphere;

  constructor(
    shader: Shader,
    bumpmap: Texture,
    atmosphere: Atmosphere,
    params: OceanParameters,
  ) {
    super(shader, 2);
    this.bumpmap = bumpmap;
    this.atmosphere = atmosphere;
    this.updateParameters(params);
  }

  public updateParameters(params: OceanParameters) {
    console.log(params);

    this.setUniform("u_Radius", params.radius * params.scale);
    this.setUniform("u_Center", params.center.elements);
    this.setUniform(
      "u_WaterMultipliers",
      new Float32Array([params.depthCoefficient, params.alphaCoefficient]),
    );
    this.setUniform("u_WaterColorShallow", params.shallowColor.toArray());
    this.setUniform("u_WaterColorDeep", params.deepColor.toArray());
    this.setUniform("u_WaveStrength", params.waveStrength);
    this.setUniform(
      "u_BumpSettings",
      new Float32Array([
        params.waveTiling1 * params.scale,
        (params.waveSpeed1 / 100000) * params.scale,
        params.waveTiling2 * params.scale,
        (params.waveSpeed2 / 100000) * params.scale,
      ]),
    );
    this.setUniform(
      "u_FresnelParams",
      new Float32Array([params.fresnelNormalStrength, params.fresnelShininess, params.fresnelBias, params.fresnelStrength]),
    );
    this.setUniform(
      "u_SpecularParams",
      new Float32Array([params.specularNormalStrength, params.specularShininess])
    );
    this.setUniform(
      "u_SpecularReflectance",
      params.specularReflectance.toArray()
    );

    this.setUniform("u_Skybox", LightingService.getGlobalSkyboxCubemap()!);

    for (const [name, value] of Object.entries(this.atmosphere.uniforms)) {
      if (name == "u_SceneTexture" || name == "u_DepthTexture") {
        continue;
      }
      this.setUniform(`${name}_Atmosphere`, value);
    }

    console.log(this.uniforms);

    this.setUniform("u_Bumpmap", this.bumpmap);
  }

  public static async initialize(
    gl: WebGLRenderingContext,
    atmosphere: Atmosphere,
    params: OceanParameters,
  ) {
    const shader = await Shader.fromFiles(
      gl,
      "./src/shaders/sphere_ocean/vert.glsl",
      "./src/shaders/sphere_ocean/frag.glsl",
    );

    if (!shader) {
      throw new Error("Could not load sphere ocean shaders");
    }

    const bumpmap = new Texture(gl, TextureType.Texture2D);
    await bumpmap.load2D("./resources/normalmap.png");

    return new SphereOcean(shader, bumpmap, atmosphere, params);
  }
}
