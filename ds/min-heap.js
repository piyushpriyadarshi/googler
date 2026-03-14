export class MinHeap {
  constructor() {
    this.heap = [];
  }

  #parent(i) { return (i - 1) >> 1; }
  #left(i) { return (i << 1) + 1; }
  #right(i) { return (i << 1) + 2; }
  #swap(i, j) { [this.heap[i], this.heap[j]] = [this.heap[j], this.heap[i]]; }

  insert(val) {
    this.heap.push(val);
    this.#heapifyUp(this.heap.length - 1);
  }

  #heapifyUp(i) {
    while (i > 0 && this.heap[this.#parent(i)] > this.heap[i]) {
      this.#swap(i, this.#parent(i));
      i = this.#parent(i);
    }
  }

  extractMin() {
    if (this.heap.length === 0) return null;
    if (this.heap.length === 1) return this.heap.pop();
    const min = this.heap[0];
    this.heap[0] = this.heap.pop();
    this.#heapifyDown(0);
    return min;
  }

  #heapifyDown(i) {
    let minIdx = i;
    const l = this.#left(i), r = this.#right(i);
    if (l < this.heap.length && this.heap[l] < this.heap[minIdx]) minIdx = l;
    if (r < this.heap.length && this.heap[r] < this.heap[minIdx]) minIdx = r;
    if (minIdx !== i) {
      this.#swap(i, minIdx);
      this.#heapifyDown(minIdx);
    }
  }

  peek() { return this.heap[0] ?? null; }
  size() { return this.heap.length; }
  isEmpty() { return this.heap.length === 0; }
}
