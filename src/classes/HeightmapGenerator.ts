import { Material } from "./Material";
import { Mesh } from "./Mesh";
import { Shader } from "./Shader";
import { Renderer } from "./Renderer";
import { Texture, TextureType } from "./Texture";
import { Point3D, KDTree } from "./KDTree";

interface BaseNoise {
    numLayers: number;
    lacunarity: number;
    persistence: number;
    scale: number;
    elevation: number;
    heightOffset: number;
    noiseOffset: Vector3;
    // Optional properties for ridge noise
    gain?: number;
    power?: number;
    peakSmoothing?: number;
}

export class StandardNoise implements BaseNoise {
    public numLayers: number = 4.0;
    public lacunarity: number = 2.0;
    public persistence: number = 0.5;
    public scale: number = 1.0;
    public elevation: number = 1.0;
    public heightOffset: number = 0.0; // Corresponds to verticalShift
    public noiseOffset: Vector3 = new Vector3(0.0, 0.0, 0.0);
}

export class RidgeNoise implements BaseNoise {
    public numLayers: number = 5;
    public lacunarity: number = 2.0;
    public persistence : number = 0.5;
    public scale: number = 1.0;
    public gain: number = 1.0; // Used for mask/blend start
    public power: number = 2.0; // Exponent for sharpening ridges
    public elevation: number = 1.0;
    public peakSmoothing: number = 0.0;
    public heightOffset: number = 0.0; // Corresponds to verticalShift
    public noiseOffset: Vector3 = new Vector3(0.0, 0.0, 0.0);
}

class NoisePacker {
    public static pack(settings: BaseNoise): Float32Array {
        const isRidge = 'power' in settings;
        const packed = new Float32Array(12);

        packed[0] = settings.noiseOffset.elements[0];
        packed[1] = settings.noiseOffset.elements[1];
        packed[2] = settings.noiseOffset.elements[2];
        packed[3] = settings.numLayers;

        packed[4] = settings.persistence;
        packed[5] = settings.lacunarity;
        packed[6] = settings.scale;
        packed[7] = settings.elevation;

        packed[8] = settings.heightOffset;
        packed[9] = isRidge ? (settings as RidgeNoise).gain : 0.0;
        packed[10] = isRidge ? (settings as RidgeNoise).power : 0.0;
        packed[11] = isRidge ? (settings as RidgeNoise).peakSmoothing : 0.0;

        return packed;
    }
}

export class HeightmapGenerator {
    mesh: Mesh;
    material?: Material;

    private fbo: WebGLFramebuffer;
    private readFbo: WebGLFramebuffer;
    private heightTexture: Texture;
    private normalTexture: Texture;
    private shader?: Shader;
    private textureSize: number;
    private isGenerated: boolean = false;
    private renderer: Renderer;

    private minHeight: number = 0;
    private maxHeight: number = 0;
    private lowestPoint: Vector3 = new Vector3();
    private highestPoint: Vector3 = new Vector3();
    private heightPixels: Float32Array | null = null;
    private kdTree: KDTree | null = null;

    constructor(gl: WebGLRenderingContext, mesh: Mesh) {
        this.mesh = mesh;

        const floatTexExt = gl.getExtension('OES_texture_float');
        const floatFBOExt = gl.getExtension('WEBGL_color_buffer_float');
        const drawBuffersExt = gl.getExtension('WEBGL_draw_buffers');

        if (!floatTexExt || !floatFBOExt) {
            throw new Error("Cannot generate heightmap: Missing required float extensions (OES_texture_float/WEBGL_color_buffer_float).");
        }

        if (!drawBuffersExt) {
            throw new Error("Cannot generate heightmap: required draw_buffers extension is absent (for MRT).");
        }

        const vertexCount = this.mesh.vertices.length / 3;
        this.textureSize = Math.ceil(Math.sqrt(vertexCount));

        this.renderer = new Renderer(gl, this.textureSize, this.textureSize);

        this.mesh.texcoords = new Float32Array(vertexCount * 2);
        for (let i = 0; i < vertexCount; ++i) {
            // These coordinates are designed to map vertices 1:1 to pixel centers (0.5 offset)
            this.mesh.texcoords[i * 2 + 0] = ((i % this.textureSize) + 0.5) / this.textureSize;
            this.mesh.texcoords[i * 2 + 1] = (Math.floor(i / this.textureSize) + 0.5) / this.textureSize;
        }

        console.log(`Setting up Data Texture: ${vertexCount} vertices mapped to ${this.textureSize}x${this.textureSize} texture.`);

        this.heightTexture = new Texture(gl, TextureType.Texture2D);
        this.normalTexture = new Texture(gl, TextureType.Texture2D);

        // it may be possible to pack normals and heights into one float RGBA texture, if every value is a distinct float.
        // from experimentation and online research it seems like it is not good to rely on such behavior
        this.heightTexture.load2DBlank(this.textureSize, this.textureSize, gl.RGBA, gl.FLOAT, gl.NEAREST);
        this.normalTexture.load2DBlank(this.textureSize, this.textureSize, gl.RGBA, gl.FLOAT, gl.NEAREST);

        this.fbo = gl.createFramebuffer()!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);

        gl.framebufferTexture2D(gl.FRAMEBUFFER, drawBuffersExt.COLOR_ATTACHMENT0_WEBGL, gl.TEXTURE_2D, this.heightTexture.getWebGLTexture(), 0);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, drawBuffersExt.COLOR_ATTACHMENT1_WEBGL, gl.TEXTURE_2D, this.normalTexture.getWebGLTexture(), 0);

        drawBuffersExt.drawBuffersWEBGL([
            drawBuffersExt.COLOR_ATTACHMENT0_WEBGL,
            drawBuffersExt.COLOR_ATTACHMENT1_WEBGL
        ]);

        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
            throw new Error("FBO is not complete! Status: " + gl.checkFramebufferStatus(gl.FRAMEBUFFER));
        }

        this.readFbo = gl.createFramebuffer()!;

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);

        const points: Point3D[] = new Array(vertexCount);
        for (let i = 0; i < vertexCount; i++) {
            points[i] = {
                pos: new Vector3(mesh.vertices[i * 3 + 0], mesh.vertices[i * 3 + 1], mesh.vertices[i * 3 + 2]),
                index: i
            };
        }

        this.kdTree = new KDTree(points);
    }

     private readHeightmapData(gl: WebGLRenderingContext) {
        const vertices = this.mesh.vertices;
        const vertexCount = vertices.length / 3;
        const size = this.textureSize;

        gl.bindFramebuffer(gl.FRAMEBUFFER, this.readFbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.heightTexture.getWebGLTexture(), 0);

        const pixels = new Float32Array(size * size * 4);
        gl.readPixels(
            0, 0, size, size,
            gl.RGBA, gl.FLOAT, pixels
        );

        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);

        const rValues = new Float32Array(vertexCount);
        for (let i = 0; i < vertexCount; i++) {
            rValues[i] = pixels[i * 4];
        }

        this.heightPixels = rValues;

        let currentMin = Infinity;
        let currentMax = -Infinity;
        let lowestIndex = 0;
        let highestIndex = 0;

        for (let i = 0; i < vertexCount; i++) {
            const height = this.heightPixels[i];

            if (height < currentMin) {
                currentMin = height;
                lowestIndex = i;
            }
            if (height > currentMax) {
                currentMax = height;
                highestIndex = i;
            }
        }

        this.minHeight = currentMin;
        this.maxHeight = currentMax;
        this.lowestPoint = new Vector3(
            this.mesh.vertices[lowestIndex * 3 + 0],
            this.mesh.vertices[lowestIndex * 3 + 1],
            this.mesh.vertices[lowestIndex * 3 + 2]
        );
        this.highestPoint = new Vector3(
            this.mesh.vertices[highestIndex * 3 + 0],
            this.mesh.vertices[highestIndex * 3 + 1],
            this.mesh.vertices[highestIndex * 3 + 2]
        );

        console.log(`Global Min Height: ${this.minHeight.toFixed(4)}, Max Height: ${this.maxHeight.toFixed(4)}`);
    }

    public async loadShaders(gl: WebGLRenderingContext, vert: string, frag: string) {
        const shader = await Shader.fromFiles(gl, vert, frag);

        if (!shader) {
            throw new Error("Failed to load heightmap generator shaders");
        }

        this.shader = shader;
        this.material = new Material(shader, undefined, gl.POINTS);
    }

    public generate(gl: WebGLRenderingContext, noiseSettings: Record<string, BaseNoise>) {
        if (!this.shader || !this.material) {
            throw new Error("Shaders have not been loaded");
        }

        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
        gl.viewport(0, 0, this.textureSize, this.textureSize);
        gl.clearColor(0.0, 0.0, 0.0, 0.0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        for (const [name, value] of Object.entries(noiseSettings)) {
            this.material.setUniform(`noiseParams_${name}`, NoisePacker.pack(value));
        }

        this.renderer.submit({
            mesh: this.mesh,
            material: this.material
        });

        this.renderer.updateDimensions(this.textureSize, this.textureSize);
        this.renderer.render(0);

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        this.isGenerated = true;

        this.readHeightmapData(gl);
    }

    public getHeightAtPosition(p: Vector3): number {
        if (!this.kdTree || !this.heightPixels || !this.isGenerated) {
            return this.getMinHeight();
        }

        const nearestPoint = this.kdTree.nearestNeighbor({
            x: p.elements[0],
            y: p.elements[1],
            z: p.elements[2]
        });

        if (!nearestPoint) {
            console.error("KDTree failed to find nearest neighbor.");
            return this.getMinHeight();
        }

        const vertexIndex_i = nearestPoint.index;

        return this.heightPixels[vertexIndex_i];
    }

    public isReady(): boolean { return this.isGenerated; }
    public getNormalTexture(): Texture { return this.normalTexture; }
    public getHeightTexture(): Texture { return this.heightTexture; }
    public getMinHeight(): number { return this.minHeight; }
    public getMaxHeight(): number { return this.maxHeight; }
    public getLowestPoint(): Vector3 { return this.lowestPoint; }
    public getHighestPoint(): Vector3 { return this.highestPoint; }
}
