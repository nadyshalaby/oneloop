/** A binary min-heap of numeric keys with a payload, for path search. */
export class MinHeap {
  #keys = [];
  #values = [];

  get size() {
    return this.#keys.length;
  }

  push(key, value) {
    this.#keys.push(key);
    this.#values.push(value);
    let child = this.#keys.length - 1;
    while (child > 0) {
      const parent = (child - 1) >> 1;
      if (this.#keys[parent] <= this.#keys[child]) break;
      this.#swap(parent, child);
      child = parent;
    }
  }

  /** Removes and returns the payload with the smallest key (undefined when empty). */
  pop() {
    if (this.#keys.length === 0) return undefined;
    const top = this.#values[0];
    const lastKey = this.#keys.pop();
    const lastValue = this.#values.pop();
    if (this.#keys.length > 0) {
      this.#keys[0] = lastKey;
      this.#values[0] = lastValue;
      this.#sinkFrom(0);
    }
    return top;
  }

  #sinkFrom(start) {
    let parent = start;
    for (;;) {
      const left = 2 * parent + 1;
      const right = left + 1;
      let smallest = parent;
      if (left < this.#keys.length && this.#keys[left] < this.#keys[smallest]) smallest = left;
      if (right < this.#keys.length && this.#keys[right] < this.#keys[smallest]) smallest = right;
      if (smallest === parent) return;
      this.#swap(parent, smallest);
      parent = smallest;
    }
  }

  #swap(first, second) {
    [this.#keys[first], this.#keys[second]] = [this.#keys[second], this.#keys[first]];
    [this.#values[first], this.#values[second]] = [this.#values[second], this.#values[first]];
  }
}
