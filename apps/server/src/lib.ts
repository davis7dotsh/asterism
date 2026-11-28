/** In-process use of the server (the play CLI's `--local` mode, tests). */
export { Rooms } from "./rooms.ts";
export { MemoryDataSchema, type MemoryData, RoomStore, makeMemoryStore } from "./store.ts";
export { start, readConfig } from "./app.ts";
