type UpdateCallback = (dt: number) => void;

interface UpdateEntry {
    callback: UpdateCallback;
    priority: number;
}

export class Run {
    private updates: UpdateEntry[] = [];

    public bind(callback: UpdateCallback, priority: number = 0): void {
        this.updates.push({ callback, priority });
        this.updates.sort((a, b) => b.priority - a.priority);
    }

    public unbind(callback: UpdateCallback): void {
        this.updates = this.updates.filter(entry => entry.callback !== callback);
    }

    public update(dt: number): void {
        for (const entry of this.updates) {
            entry.callback(dt);
        }
    }

    public clear(): void {
        this.updates = [];
    }
}

export const RunService = new Run();