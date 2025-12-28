import { Color3, Color4 } from "../classes/Color";

type GuiElementType = "slider" | "checkbox" | "color" | "numberArray";

interface GuiElement {
    id: string;
    type: GuiElementType;
    label: string;
    value: any;
    element: HTMLElement;
}

export class Gui {
    private container: HTMLDivElement;
    private elements: Map<string, GuiElement> = new Map();
    private header: HTMLDivElement;
    private collapsed = false;
    private currentSection: HTMLDivElement | null = null;
    private changeCallbacks: Map<string, (value: number | number[] | Color3 | Boolean) => void> = new Map();

    constructor() {
        this.container = document.createElement("div");
        Object.assign(this.container.style, {
            position: "absolute",
            top: "10px",
            left: "10px",
            background: "rgba(30,30,30,0.9)",
            color: "#eee",
            padding: "8px",
            borderRadius: "8px",
            fontFamily: "monospace",
            fontSize: "13px",
            zIndex: "9999",
            userSelect: "none",
            width: "240px",
        });

        this.header = document.createElement("div");
        this.header.innerText = "Config GUI";
        Object.assign(this.header.style, {
            fontWeight: "bold",
            cursor: "move",
            padding: "4px 0",
            borderBottom: "1px solid #555",
        });
        this.container.appendChild(this.header);

        document.body.appendChild(this.container);
        this.makeDraggable();
        this.makeCollapsible();
    }

    public onChange(id: string, callback: (value: any) => void) {
        this.changeCallbacks.set(id, callback);
    }

    public addSection(title: string) {
        const sectionHeader = document.createElement("div");
        sectionHeader.textContent = title;
        Object.assign(sectionHeader.style, {
            fontWeight: "bold",
            marginTop: "8px",
            marginBottom: "4px",
            cursor: "pointer",
            borderBottom: "1px solid #444",
        });

        const sectionContent = document.createElement("div");
        Object.assign(sectionContent.style, {
            marginLeft: "6px",
            display: "none",
        });

        sectionHeader.onclick = () => {
            const isCollapsed = sectionContent.style.display === "none";
            sectionContent.style.display = isCollapsed ? "block" : "none";
        };

        this.container.appendChild(sectionHeader);
        this.container.appendChild(sectionContent);
        this.currentSection = sectionContent;
    }

    private appendToCurrentSection(el: HTMLElement) {
        (this.currentSection || this.container).appendChild(el);
    }

    public addSlider(id: string, min: number, max: number, value: number, label?: string, step?: number) {
        if (this.elements.has(id)) return;

        const wrapper = document.createElement("div");
        wrapper.style.margin = "6px 0";

        const nameLabel = document.createElement("div");
        nameLabel.textContent = label || id;
        nameLabel.style.marginBottom = "2px";

        const input = document.createElement("input");
        input.type = "range";
        input.min = min.toString();
        input.max = max.toString();
        input.step = step !== undefined ? step.toString() : "0.001";
        input.value = value.toString();
        input.style.width = "100%";

        const valLabel = document.createElement("span");
        valLabel.textContent = value.toString();

        let currentValue = value;
        const updateValue = () => {
            const parsedValue = parseFloat(input.value);
            valLabel.textContent = parsedValue.toFixed(3);
            this.elements.get(id)!.value = parsedValue;
            currentValue = parsedValue;
        };

        input.oninput = updateValue;

        const fireChange = () => {
            const cb = this.changeCallbacks.get(id);
            if (cb) cb(currentValue);
        };

        input.onmouseup = fireChange;
        input.onchange = fireChange;
        input.onblur = fireChange;


        wrapper.append(nameLabel, input, valLabel);
        this.appendToCurrentSection(wrapper);

        this.elements.set(id, { id, type: "slider", label: label || id, value, element: input });
    }

    public addCheckbox(id: string, value: boolean, label?: string) {
        if (this.elements.has(id)) return;

        const wrapper = document.createElement("div");
        wrapper.style.margin = "6px 0";

        const input = document.createElement("input");
        input.type = "checkbox";
        input.checked = value;

        const nameLabel = document.createElement("label");
        nameLabel.textContent = " " + (label || id);

        input.onchange = () => {
            this.elements.get(id)!.value = input.checked;
            const cb = this.changeCallbacks.get(id);
            if (cb) cb(input.checked);
        };

        wrapper.append(input, nameLabel);
        this.appendToCurrentSection(wrapper);

        this.elements.set(id, { id, type: "checkbox", label: label || id, value, element: input });
    }

    public addColorPicker(id: string, value: Color3 | Color4, label?: string) {
        if (this.elements.has(id)) return;

        const wrapper = document.createElement("div");
        wrapper.style.margin = "6px 0";

        const nameLabel = document.createElement("div");
        nameLabel.textContent = label || id;

        const input = document.createElement("input");
        input.type = "color";

        const color3 = value instanceof Color4 ? value.toColor3() : value;
        input.value = color3.toHexString();

        input.style.width = "100%";

        let currentColor = value;

        input.oninput = () => {
            const newColor = Color3.fromHex(input.value);
            if (value instanceof Color4) {
                currentColor = new Color4(newColor.r, newColor.g, newColor.b, value.a);
            } else {
                currentColor = newColor;
            }
            this.elements.get(id)!.value = currentColor;
        };

        const fireChange = () => {
            const cb = this.changeCallbacks.get(id);
            if (cb) cb(currentColor);
        };
        input.onchange = fireChange;
        input.onblur = fireChange;


        wrapper.append(nameLabel, input);
        this.appendToCurrentSection(wrapper);

        this.elements.set(id, {
            id,
            type: "color",
            label: label || id,
            value,
            element: input,
        });
    }

    public addNumberInputs(id: string, count: number, values: number[], label?: string, step = 0.01) {
        if (this.elements.has(id)) return;

        const wrapper = document.createElement("div");
        wrapper.style.margin = "6px 0";

        const nameLabel = document.createElement("div");
        nameLabel.textContent = label || id;
        nameLabel.style.marginBottom = "2px";

        const row = document.createElement("div");
        Object.assign(row.style, {
            display: "flex",
            gap: "4px",
        });

        const inputs: HTMLInputElement[] = [];

        for (let i = 0; i < count; i++) {
            const input = document.createElement("input");
            input.type = "number";
            input.value = (values[i] ?? 0).toString();
            input.step = step.toString();
            input.style.width = "100%";
            input.style.flex = "1";
            row.appendChild(input);
            inputs.push(input);
        }

        inputs.forEach((input) => {
            input.oninput = () => {
                const vals = inputs.map((i) => parseFloat(i.value));
                this.elements.get(id)!.value = vals;

                const cb = this.changeCallbacks.get(id);
                if (cb) cb(vals);
            };
        });

        wrapper.append(nameLabel, row);
        this.appendToCurrentSection(wrapper);

        this.elements.set(id, {
            id,
            type: "numberArray",
            label: label || id,
            value: values,
            element: wrapper,
        });
    }

    public addButton(id: string, label: string, callback: () => void) {
        if (this.elements.has(id)) return;

        const wrapper = document.createElement("div");
        wrapper.style.margin = "6px 0";

        const button = document.createElement("button");
        button.textContent = label;
        Object.assign(button.style, {
            width: "100%",
            padding: "6px 8px",
            background: "#444",
            color: "#eee",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
            fontFamily: "inherit",
            fontSize: "13px",
            transition: "background 0.2s",
        });

        button.onmouseenter = () => (button.style.background = "#555");
        button.onmouseleave = () => (button.style.background = "#444");

        button.onclick = () => {
            try {
                callback();
            } catch (err) {
                console.error(`Error in button callback '${id}':`, err);
            }
        };

        wrapper.appendChild(button);
        this.appendToCurrentSection(wrapper);

        this.elements.set(id, {
            id,
            type: "button" as any,
            label,
            value: null,
            element: button,
        });
    }


    public getValue<T = Color3 | Color4 | boolean | number | number[]>(id: string): T | undefined {
        const element = this.elements.get(id);
        if (!element) return undefined;

        switch (element.type) {
            case "color":
                return element.value as unknown as T;
            case "checkbox":
                return !!element.value as unknown as T;
            case "slider":
                return Number(element.value) as unknown as T;
            case "numberArray":
                return element.value as unknown as T;
            default:
                return element.value as T;
        }
    }

    private makeDraggable() {
        let offsetX = 0, offsetY = 0, dragging = false;
        this.header.onmousedown = (e) => {
            dragging = true;
            offsetX = e.clientX - this.container.offsetLeft;
            offsetY = e.clientY - this.container.offsetTop;
        };
        document.onmousemove = (e) => {
            if (!dragging) return;
            this.container.style.left = `${e.clientX - offsetX}px`;
            this.container.style.top = `${e.clientY - offsetY}px`;
        };
        document.onmouseup = () => (dragging = false);
    }

    private makeCollapsible() {
        this.header.ondblclick = () => {
            this.collapsed = !this.collapsed;
            for (const child of Array.from(this.container.children)) {
                if (child !== this.header) {
                    (child as HTMLElement).style.display = this.collapsed ? "none" : "";
                }
            }
        };
    }
}

export const GuiService = new Gui();
