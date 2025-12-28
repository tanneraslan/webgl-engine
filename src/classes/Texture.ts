export enum TextureType {
    Texture2D,
    CubeMap
}

export class Texture {
    private gl: WebGLRenderingContext;
    private texture: WebGLTexture | null = null;
    private type: TextureType;
    private loaded: boolean = false;

    constructor(gl: WebGLRenderingContext, type: TextureType = TextureType.Texture2D) {
        this.gl = gl;
        this.type = type;
        this.texture = gl.createTexture();
    }

    public load2DBlank(width: number, height: number, format: GLenum, type: GLenum, filter: GLenum) {
        const gl = this.gl;

        gl.bindTexture(gl.TEXTURE_2D, this.texture);

        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); 
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);

        gl.texImage2D(gl.TEXTURE_2D, 0, format, width, height, 0, format, type, null);
        
        gl.bindTexture(gl.TEXTURE_2D, null);

        this.loaded = true;
    }

    public async load2D(url: string, enableMipmaps: boolean = true) {
        const gl = this.gl;
        const img = await this.loadImage(url);

        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); 
        
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

        const isPOT = (img.width & (img.width - 1)) == 0 && (img.height & (img.height - 1)) == 0;
        
        if (enableMipmaps && isPOT) {
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        } else {
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); 
        }

        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        
        if (!isPOT) {
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        } else {
            // Only use REPEAT if the texture is verified to be POT.
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        }

        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);

        this.loaded = true;
    }

    async loadRawHeightmap(url: string, resolution: number) {
        if (this.type !== TextureType.Texture2D) {
            throw new Error("Attempted to load heightmap on non-2D Texture object.");
        }
        
        const gl = this.gl;

        const response = await fetch(url);
        const arrayBuffer = await response.arrayBuffer();

        const dataView = new DataView(arrayBuffer);
            const numPixels = arrayBuffer.byteLength / 2;
            const floatData = new Float32Array(numPixels);
            const MAX_UINT16 = 65535.0; // 2^16 - 1
            
            let sum = 0;
            let maxVal = 0;

            for (let i = 0; i < numPixels; i++) {
                const rawValue = dataView.getUint16(i * 2, false);
                
                if (i < 100) {
                    sum += rawValue;
                    if (rawValue > maxVal) maxVal = rawValue;
                }
                
                floatData[i] = rawValue / MAX_UINT16;
            }

        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); // flipped vertically
        
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.LUMINANCE,
            resolution,
            resolution,
            0,   
            gl.LUMINANCE,
            gl.FLOAT,
            floatData
        );

        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        this.loaded = true;
    }

    async loadCubeMap(urls: string[]) {
        const gl = this.gl;
        const faces = [
            gl.TEXTURE_CUBE_MAP_POSITIVE_X,
            gl.TEXTURE_CUBE_MAP_NEGATIVE_X,
            gl.TEXTURE_CUBE_MAP_POSITIVE_Y,
            gl.TEXTURE_CUBE_MAP_NEGATIVE_Y,
            gl.TEXTURE_CUBE_MAP_POSITIVE_Z,
            gl.TEXTURE_CUBE_MAP_NEGATIVE_Z
        ];

        gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.texture);

        await Promise.all(faces.map(async (target, i) => {
            const img = await this.loadImage(urls[i]);
            gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.texture);
            gl.texImage2D(target, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        }));

        gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.texture);
        gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        this.loaded = true;
    }

    public getType(): TextureType {
        return this.type;
    }

    public getWebGLTexture(): WebGLTexture | null {
        return this.texture;
    }

    private loadImage(url: string): Promise<HTMLImageElement> {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = url;
        });
    }

    bind(unit: number = 0) {
        if (!this.loaded || !this.texture) return;
        const gl = this.gl;

        gl.activeTexture(gl.TEXTURE0 + unit);
        if (this.type === TextureType.Texture2D) {
            gl.bindTexture(gl.TEXTURE_2D, this.texture);
        } else {
            gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.texture);
        }
    }

    unbind() {
        const gl = this.gl;
        if (this.type === TextureType.Texture2D) {
            gl.bindTexture(gl.TEXTURE_2D, null);
        } else {
            gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
        }
    }

    isLoaded() {
        return this.loaded;
    }
}
