////////////////////////////////////////////////////////////////////////////
//
// Copyright 2023 Realm Inc.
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

import { EstimateProgressNotificationCallback, ProgressDirection, ProgressMode } from "realm";
import { useEffect, useState } from "react";
import { UseRealmHook } from "./useRealm";

type UserProgressHook = {
  direction: ProgressDirection;
  mode: ProgressMode;
};

export function createUseProgress(useRealm: UseRealmHook): ({ direction, mode }: UserProgressHook) => number | null {
  return function useProgress({ direction, mode }: UserProgressHook): number | null {
    const realm = useRealm();
    const [progress, setProgress] = useState<number | null>(null);

    useEffect(() => {
      const syncSession = realm.syncSession;
      if (!syncSession) {
        throw new Error("No sync session found.");
      }
      const callback: EstimateProgressNotificationCallback = (estimate) => {
        setProgress(estimate);
      };

      let registered = false;
      const register = () => {
        if (!registered) {
          syncSession.addProgressNotification(direction, mode, callback);
          registered = true;
        }
      };
      const unregister = () => {
        if (registered) {
          syncSession.removeProgressNotification(callback);
          registered = false;
        }
      };

      // Re-register after a reconnect (including resuming a paused session
      // when the app returns from the background).
      const onConnectionChange = (state: string) => {
        if (state === "connected") {
          unregister();
          register();
        }
      };

      register();
      const canObserveConnection = typeof syncSession.addConnectionNotification === "function";
      if (canObserveConnection) {
        syncSession.addConnectionNotification(onConnectionChange);
      }

      return () => {
        if (canObserveConnection) {
          syncSession.removeConnectionNotification(onConnectionChange);
        }
        unregister();
      };
    }, [realm, direction, mode]);

    return progress;
  };
}
