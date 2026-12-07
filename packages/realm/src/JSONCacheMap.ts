////////////////////////////////////////////////////////////////////////////
//
// Copyright 2022 Realm Inc.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
//
////////////////////////////////////////////////////////////////////////////

import type { RealmObject } from "./Object";
import type { DefaultObject } from "./schema";
import { OBJECT_INTERNAL, OBJECT_REALM } from "./symbols";

/** @internal */
export class JSONCacheMap extends Map<number, Map<string, DefaultObject>> {
  /**
   * Transaction generation the cached entries belong to. Entries are only valid while the
   * Realm stays on this committed state: any successful write transaction advances the
   * generation and invalidates the whole cache, so a later export never observes stale values.
   * A cache reused within the same generation (e.g. the same `toJSON` traversal) still collapses
   * multiple occurrences of the same object into a single serialized reference.
   */
  private generation: number | undefined;

  add<T>(object: RealmObject<T>, value: DefaultObject) {
    const generation = object[OBJECT_REALM].transactionGeneration;
    if (this.generation !== generation) {
      // The Realm committed since this cache was populated: drop every stale entry.
      this.clear();
      this.generation = generation;
    }
    const tableKey = object[OBJECT_INTERNAL].table.key;
    let cachedMap = this.get(tableKey);
    if (!cachedMap) {
      cachedMap = new Map();
      this.set(tableKey, cachedMap);
    }
    cachedMap.set(object._objectKey(), value);
  }
  find<T>(object: RealmObject<T>) {
    const generation = object[OBJECT_REALM].transactionGeneration;
    if (this.generation !== generation) {
      // Nothing in the cache belongs to the current committed state.
      return undefined;
    }
    return this.get(object[OBJECT_INTERNAL].table.key)?.get(object._objectKey());
  }
}
