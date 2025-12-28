import { Instance } from "./Instance";

export class Body extends Instance {
    public transform: Matrix4;

    constructor(name: string = "Body", initialTransform: Matrix4 = new Matrix4()) {
        super(name);
        this.transform = initialTransform;
    }

    protected override inheritProperties(other: Body): void {
        super.inheritProperties(other);
        this.transform = other.transform;
    }

    public getWorldMatrix(): Matrix4 {
        const parent = this.getParent();

        if (parent instanceof Body) {
            return parent.getWorldMatrix().multiply(this.transform);
        }

        return new Matrix4(this.transform);
    }

    public setTransform(matrix: Matrix4): void {
        this.transform = matrix;
    }

    public override clone(): Body {
        const clone = new Body();
        clone.inheritProperties(this);
        return clone;
    }
}
