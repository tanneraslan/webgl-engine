export class Instance {
    public name: string;
    
    private parent: Instance | null = null;
    private children: Instance[] = [];
    private attributes: Record<string, any> = {};

    constructor(name: string = "Instance") {
        this.name = name;
    }

    protected inheritProperties(other: Instance): void {
        this.name = other.name;

        for (const key in this.attributes) {
            other.attributes[key] = structuredClone(this.attributes[key]);
        }

        for (const child of this.children) {
            const childClone = child.clone();
            childClone.setParent(other);
        }
    }

    public getParent(): Instance | null {
        return this.parent;
    }

    public setParent(parent: Instance | null): void {
        if (this.parent) {
            const idx = this.parent.children.indexOf(this);
            if (idx !== -1) this.parent.children.splice(idx, 1);
        }

        this.parent = parent;
        if (parent) {
            parent.children.push(this);
        }
    }

    public getChildren(): Instance[] {
        return [...this.children];
    }

    public getDescendants(): Instance[] {
        const result: Instance[] = [];

        const recurse = (obj: Instance) => {
            for (const child of obj.children) {
                result.push(child);
                recurse(child);
            }
        };

        recurse(this);
        return result;
    }

    public destroy(): void {
        if (this.parent) {
            const idx = this.parent.children.indexOf(this);
            if (idx !== -1) this.parent.children.splice(idx, 1);
            this.parent = null;
        }

        for (const child of this.children) {
            child.destroy();
        }
        this.children = [];
    }

    public clone(): Instance {
        const clone = new Instance();
        clone.inheritProperties(this);
        return clone;
    }

    public setAttribute(key: string, value: any): void {
        this.attributes[key] = value;
    }

    public getAttribute<T = any>(key: string): T | undefined {
        return this.attributes[key] as T | undefined;
    }

    public getAttributes(): Record<string, any> {
        return { ...this.attributes };
    }
}
