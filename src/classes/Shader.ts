export class Shader {
    public program: WebGLProgram;
    private gl: WebGLRenderingContext;
    private uniformLocations: Map<string, WebGLUniformLocation> = new Map();

    constructor(gl: WebGLRenderingContext, program: WebGLProgram) {
        this.gl = gl;
        this.program = program;
    }

    public use() {
        this.gl.useProgram(this.program);
    }

    public getUniform(name: string): WebGLUniformLocation {
        if (!this.uniformLocations.has(name)) {
            const location = this.gl.getUniformLocation(this.program, name);
            if (location === null) throw new Error(`Uniform "${name}" not found`);
            this.uniformLocations.set(name, location);
        }
        return this.uniformLocations.get(name)!;
    }

    public tryGetUniform(name: string): WebGLUniformLocation | null {
        if (!this.uniformLocations.has(name)) {
            const location = this.gl.getUniformLocation(this.program, name);
            
            if (location) {
                this.uniformLocations.set(name, location);
            }

            return location;
        }
        return this.uniformLocations.get(name)!;
    }

    public static async fromFiles(gl: WebGLRenderingContext, vertPath: string, fragPath: string): Promise<Shader | null> {
        const [vertSrc, fragSrc] = await Promise.all([
            fetch(vertPath).then(r => r.text()),
            fetch(fragPath).then(r => r.text())
        ]);
        const program = createProgram(gl, vertSrc, fragSrc);

        if (!program) {
            console.error("Shader failed to compile");
            return null;
        }

        return new Shader(gl, program);
    }
}
