type Handler = (...args: unknown[]) => void;

export class FakeMap {
  static instances: FakeMap[] = [];
  handlers = new Map<string, Handler[]>();
  removed = false;
  calls: Array<[string, unknown?]> = [];
  constructor(public options: Record<string, unknown>) {
    FakeMap.instances.push(this);
  }
  on(event: string, cb: Handler) {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), cb]);
    return this;
  }
  fire(event: string) {
    (this.handlers.get(event) ?? []).forEach((h) => h());
  }
  jumpTo = (o: unknown) => void this.calls.push(["jumpTo", o]);
  flyTo = (o: unknown) => void this.calls.push(["flyTo", o]);
  stop = () => void this.calls.push(["stop"]);
  resize = () => void this.calls.push(["resize"]);
  zoomIn = () => void this.calls.push(["zoomIn"]);
  zoomOut = () => void this.calls.push(["zoomOut"]);
  remove = () => {
    this.removed = true;
    this.calls.push(["remove"]);
  };
}

export class FakeMarker {
  static instances: FakeMarker[] = [];
  lngLat: [number, number] | undefined;
  removed = false;
  element: HTMLElement;
  constructor(opts: { element: HTMLElement }) {
    this.element = opts.element;
    FakeMarker.instances.push(this);
  }
  setLngLat(l: [number, number]) {
    this.lngLat = l;
    return this;
  }
  addTo() {
    document.body.appendChild(this.element);
    return this;
  }
  remove() {
    this.removed = true;
    this.element.remove();
    return this;
  }
}

export const resetFakeMapbox = () => {
  FakeMap.instances = [];
  FakeMarker.instances = [];
};

export const mapboxMock = () => ({ default: { Map: FakeMap, Marker: FakeMarker } });
