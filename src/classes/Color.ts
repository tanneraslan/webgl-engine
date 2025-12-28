export class Color3 {
    public r: number;
    public g: number;
    public b: number;

    constructor(r: number = 1, g: number = 1, b: number = 1) {
        this.r = r;
        this.g = g;
        this.b = b;
    }

    static fromColor4(col: Color4) {
        return new Color3(
            col.r,
            col.g,
            col.b
        )
    }

    static fromBytes(r: number, g: number, b: number): Color3 {
        return new Color3(
            r / 255,
            g / 255,
            b / 255,
        );
    }

    static fromHex(hex: string): Color3 {
        return Color3.fromColor4(Color4.fromHex(hex));
    }

    static lerp(a: Color3, b: Color3, t: number): Color3 {
        return new Color3(
            a.r + (b.r - a.r) * t,
            a.g + (b.g - a.g) * t,
            a.b + (b.b - a.b) * t
        );
    }
    toColor4(alpha: number = 1): Color4 {
        return new Color4(this.r, this.g, this.b, alpha);
    }

    toArray(): Float32Array {
        return new Float32Array([this.r, this.g, this.b]);
    }

    toHexString(): string {
        const r = Math.round(this.r * 255);
        const g = Math.round(this.g * 255);
        const b = Math.round(this.b * 255);
        return `#${((1 << 24) + (r << 16) + (g << 8) + b)
            .toString(16)
            .slice(1)
            .toUpperCase()}`;
    }

    scale(factor: number): Color3 {
        return new Color3(
            this.r * factor,
            this.g * factor,
            this.b * factor
        );
    }
}

export class Color4 extends Color3 {
    public a: number;

    constructor(r: number = 1, g: number = 1, b: number = 1, a: number = 1) {
        super(r,g,b);
        this.a = a;
    }

    static override fromBytes(r: number, g: number, b: number, a: number = 255): Color4 {
        return new Color4(
            r / 255,
            g / 255,
            b / 255,
            a / 255
        )
    }

    static override fromHex(hex: string): Color4 {
        hex = hex.replace("#", "");
        if (hex.length === 3) hex = hex.split("").map(c => c + c).join("");
        if (hex.length === 6) hex += "ff"; // assume opaque

        const num = parseInt(hex, 16);
        const r = (num >>> 24) & 0xff;
        const g = (num >>> 16) & 0xff;
        const b = (num >>> 8) & 0xff;
        const a = num & 0xff;

        return Color4.fromBytes(r, g, b, a);
    }

    static override lerp(a: Color4, b: Color4, t: number): Color4 {
        const result = new Color4(
            a.r + (b.r - a.r) * t,
            a.g + (b.g - a.g) * t,
            a.b + (b.b - a.b) * t,
            a.a + (b.a - a.a) * t
        );
        return result;
    }

    toColor3(): Color3 {
        return new Color3(this.r, this.g, this.b);
    }

    override toArray(): Float32Array {
        return new Float32Array([this.r, this.g, this.b, this.a]);
    }

    toHexString(): string {
        const r = Math.round(this.r * 255);
        const g = Math.round(this.g * 255);
        const b = Math.round(this.b * 255);
        const a = Math.round(this.a * 255);
        return (
            "#" +
            [r, g, b, a]
                .map(v => v.toString(16).padStart(2, "0"))
                .join("")
                .toUpperCase()
        );
    }

    override scale(factor: number): Color4 {
        return new Color4(
            this.r * factor,
            this.g * factor,
            this.b * factor,
            this.a * factor
        );
    }
}