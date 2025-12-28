import { Color3 } from "../classes/Color";
import { Skybox } from "../classes/Skybox";
import { Texture } from "../classes/Texture";

export class Lighting {
    public sunDirection: Vector3    = new Vector3(0, -1, 0);
    public sunColor: Color3         = new Color3(1, 1, 1);
    public ambientLight: Color3     = new Color3(0, 0, 0);
    public globalSkybox?: Skybox;

    constructor() {}

    public setSunDirection(dir: Vector3) {
        this.sunDirection = dir.normalize();
    }

    public setSunColor(color: Color3) {
        this.sunColor = color;
    }

    public setAmbientLight(color: Color3) {
        this.ambientLight = color;
    }

    public setGlobalSkybox(globalSkybox: Skybox) {
        this.globalSkybox = globalSkybox;
    }

    public getGlobalSkyboxCubemap(): Texture | undefined {
        return this.globalSkybox?.material.cubemap;
    }
}

export const LightingService = new Lighting();
