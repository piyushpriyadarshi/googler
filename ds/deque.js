export class Deque {
  constructor() {
    this.items = {};
    this.frontIdx = 0;
    this.backIdx = 0;
  }

  push(val) {
    this.items[this.backIdx++] = val;
  }
  unshift(val) {
    this.items[--this.frontIdx] = val;
  }

  pop() {
    if (this.isEmpty()) return undefined;
    const val = this.items[--this.backIdx];
    delete this.items[this.backIdx];
    return val;
  }

  shift() {
    if (this.isEmpty()) return undefined;
    const val = this.items[this.frontIdx];
    delete this.items[this.frontIdx++];
    return val;
  }

  front() { return this.items[this.frontIdx]; }
  back() { return this.items[this.backIdx - 1]; }
  isEmpty() { return this.backIdx === this.frontIdx; }
  size() { return this.backIdx - this.frontIdx; }
}
