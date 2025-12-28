function distSq(a: Vector3, b: {x: number, y: number, z: number}): number {
    const dx = a.elements[0] - b.x;
    const dy = a.elements[1] - b.y;
    const dz = a.elements[2] - b.z;
    return dx * dx + dy * dy + dz * dz;
}

export interface Point3D {
    pos: Vector3;
    index: number;
}

class KDTreeNode {
    public point: Point3D;
    public axis: number; 
    public left: KDTreeNode | null = null;
    public right: KDTreeNode | null = null;

    constructor(point: Point3D, axis: number) {
        this.point = point;
        this.axis = axis;
    }
}

export class KDTree {
    public root: KDTreeNode | null = null;
    private readonly dimensions = 3;

    constructor(points: Point3D[]) {
        this.root = this.buildTree(points, 0);
    }

    private buildTree(points: Point3D[], depth: number): KDTreeNode | null {
        if (points.length === 0) {
            return null;
        }

        const axis = depth % this.dimensions;

        points.sort((a, b) => a.pos.elements[axis] - b.pos.elements[axis]);

        const medianIndex = Math.floor(points.length / 2);
        const medianPoint = points[medianIndex];

        const node = new KDTreeNode(medianPoint, axis);

        node.left = this.buildTree(points.slice(0, medianIndex), depth + 1);
        node.right = this.buildTree(points.slice(medianIndex + 1), depth + 1);
        
        return node;
    }

    public nearestNeighbor(target: {x: number, y: number, z: number}): Point3D | null {
        let best: Point3D | null = null;
        let bestDistSq = Infinity;

        const targetVec = new Vector3(target.x, target.y, target.z);

        const search = (node: KDTreeNode | null) => {
            if (node === null) {
                return;
            }

            const currentDistSq = distSq(node.point.pos, target);

            if (currentDistSq < bestDistSq) {
                bestDistSq = currentDistSq;
                best = node.point;
            }

            const axis = node.axis;
            const splitVal = node.point.pos.elements[axis];
            const targetVal = targetVec.elements[axis]; 

            let firstBranch: KDTreeNode | null, secondBranch: KDTreeNode | null;
            if (targetVal < splitVal) {
                firstBranch = node.left;
                secondBranch = node.right;
            } else {
                secondBranch = node.left;
                firstBranch = node.right;
            }

            search(firstBranch);

            const axisDistSq = (targetVal - splitVal) ** 2;

            if (axisDistSq < bestDistSq) {
                search(secondBranch);
            }
        };

        search(this.root);
        return best;
    }
}