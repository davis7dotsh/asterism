import { Option, Schema } from "effect";
import { LESSONS } from "./lessons.ts";

const STORE = "asterism:lessons";
const decode = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Array(Schema.String)));

const load = (): ReadonlyArray<string> => {
  const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(STORE);
  return raw === null ? [] : Option.getOrElse(decode(raw), () => []);
};

/** Which lessons have been finished in this browser. */
class LessonsDone {
  #ids = $state.raw(load());

  has(id: string) {
    return this.#ids.includes(id);
  }

  get count() {
    return LESSONS.filter((l) => this.has(l.id)).length;
  }

  get total() {
    return LESSONS.length;
  }

  get all() {
    return this.count === this.total;
  }

  mark(id: string) {
    if (this.has(id)) return;
    this.#ids = [...this.#ids, id];
    localStorage.setItem(STORE, JSON.stringify(this.#ids));
  }
}

export const lessonsDone = new LessonsDone();
