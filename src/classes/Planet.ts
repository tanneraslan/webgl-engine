import { Color3 } from "./Color";
import { Icosphere } from "./Icosphere";
import { Material } from "./Material";
import { Shader } from "./Shader";
import { HeightmapGenerator, StandardNoise, RidgeNoise } from "./HeightmapGenerator";

export type ColorParameters = {
    waterLevel: number;
    sandThreshold: number;
    rockThreshold: number;
    snowThreshold: number;
    dirtThreshold: number;
    grassColor: Color3;
    dirtColor: Color3;
    rockColor: Color3;
    snowColor: Color3;
    sandColor: Color3;
    clayColor: Color3;
}

export type PlanetParameters = {
    baseRadius: number,
    oceanDepthMultiplier: number;
    oceanFloorDepth: number;
    oceanFloorSmoothing: number;
    mountainBlend: number;
    warpMixScale: number;
};

export type NoiseDomainSettings = {
    continents: StandardNoise;
    mountains: RidgeNoise;
    mask: StandardNoise;
    warp: StandardNoise;
};

class PlanetMaterial extends Material {
    generator: HeightmapGenerator;
    planetParams?: PlanetParameters;

    constructor(shader: Shader, generator: HeightmapGenerator) {
        if (!generator.material) {
            throw new Error("HeightmapGenerator has no loaded shaders!");
        }

        super(shader);

        this.generator = generator;
    }

    public updateColorParams(colorParams: ColorParameters) {
        this.setUniform("u_WaterLevel", colorParams.waterLevel);

        this.setUniform("u_MaterialThresholds", new Float32Array([
            colorParams.sandThreshold,
            colorParams.rockThreshold,
            colorParams.snowThreshold,
            colorParams.dirtThreshold
        ]));

        this.setUniform("u_GrassColor", colorParams.grassColor);
        this.setUniform("u_DirtColor",  colorParams.dirtColor);
        this.setUniform("u_RockColor",  colorParams.rockColor);
        this.setUniform("u_SnowColor",  colorParams.snowColor);
        this.setUniform("u_SandColor",  colorParams.sandColor);
        this.setUniform("u_ClayColor",  colorParams.clayColor);
    }

    public regenerateNoise(gl: WebGLRenderingContext, noiseDomains: NoiseDomainSettings, planetParams: PlanetParameters) {
        this.planetParams = planetParams;

        this.setUniform("u_BaseRadius", planetParams.baseRadius);

        const params = [
            planetParams.warpMixScale,  // params.x (warp scale for continent noise)
            1.0,                        // params.y (warp scale for mountain noise - default 1)
            1.0,                        // params.z (warp scale for mask noise - default 1)
            0.01                        // params.w (warp strength/multiplier - default 0.01)
        ];

        this.generator.material!.setUniform("oceanDepthMultiplier", planetParams.oceanDepthMultiplier);
        this.generator.material!.setUniform("oceanFloorDepth", planetParams.oceanFloorDepth);
        this.generator.material!.setUniform("oceanFloorSmoothing", planetParams.oceanFloorSmoothing);
        this.generator.material!.setUniform("mountainBlend", planetParams.mountainBlend);
        this.generator.material!.setUniform("params", new Float32Array(params));

        this.generator.generate(gl, noiseDomains);

        this.setUniform("u_HeightBounds", new Float32Array([
            this.generator.getMinHeight(),
            this.generator.getMaxHeight()
        ]));

        this.setUniform("u_HeightTexture", this.generator.getHeightTexture());
        this.setUniform("u_NormalTexture", this.generator.getNormalTexture());
    }
}

export class Planet {
    public sphere: Icosphere;
    public material: PlanetMaterial;

    constructor(
        sphere: Icosphere,
        material: PlanetMaterial
    ) {
        this.sphere = sphere;
        this.material = material;
    }

    public static async initialize(
        gl: WebGLRenderingContext,
        name: string = "Planet",
        numDivisons: number,
        noiseDomains: NoiseDomainSettings,
        planetParams: PlanetParameters,
        colorParams: ColorParameters,
    ) {
        const planetShader = await Shader.fromFiles(gl,
            "./src/shaders/planet/vert.glsl",
            "./src/shaders/planet/frag.glsl"
        );

        const sphere = new Icosphere(name, numDivisons);
        const generator = new HeightmapGenerator(gl, sphere);

        await generator.loadShaders(gl, "./src/shaders/earthlike_heightmap_gen/vert.glsl", "./src/shaders/earthlike_heightmap_gen/frag.glsl");

        const planetMaterial = new PlanetMaterial(planetShader!, generator);
        const planet = new Planet(sphere, planetMaterial);

        planet.regeneratePlanet(gl, noiseDomains, planetParams);
        planet.setPlanetColors(colorParams);

        return planet;
    }

    public setPlanetColors(colorParams: ColorParameters) {
        this.material.updateColorParams(colorParams);
    }

    public regeneratePlanet(gl: WebGLRenderingContext, noiseDomains: NoiseDomainSettings, planetParams: PlanetParameters) {
        this.material.regenerateNoise(gl, noiseDomains, planetParams);
    }

    public getTerrainPosAtPos(p: Vector3): Vector3 {
        if (!this.material.generator.isReady() || !this.material.planetParams) {
            return new Vector3();
        }

        const sphereWorldMatrix = this.sphere.getWorldMatrix();
        const projectedPos = new Matrix4(sphereWorldMatrix).setInverseOf(sphereWorldMatrix).multiplyVector3(p).normalize();
        const height = this.material.planetParams!.baseRadius + this.material.generator.getHeightAtPosition(projectedPos);
        const newPos = projectedPos.scaled(height);
        return sphereWorldMatrix.multiplyVector3(newPos);
    }

    public getHighestPoint(): Vector3 {
        if (!this.material.generator.isReady() || !this.material.planetParams) {
            return new Vector3();
        }

        const pos = this.material.generator.getHighestPoint();
        const scale = this.material.planetParams!.baseRadius + this.material.generator.getMaxHeight();
        return this.sphere.getWorldMatrix().multiplyVector3(pos.scaled(scale));
    }

    public getLowestPoint(): Vector3 {
        if (!this.material.generator.isReady() || !this.material.planetParams) {
            return new Vector3();
        }

        const pos = this.material.generator.getLowestPoint();
        const scale = this.material.planetParams!.baseRadius + this.material.generator.getMinHeight();
        return this.sphere.getWorldMatrix().multiplyVector3(pos.scaled(scale));
    }
}
