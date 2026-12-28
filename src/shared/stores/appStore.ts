import { createStore } from 'tempest-react-native-sdk/store';

export type UserType = 'comum' | 'analista';

type AppState = {
  userType: UserType;
  setUserType(next: UserType): void;
};

function normalizeUserType(value: unknown): UserType {
  return value === 'analista' ? 'analista' : 'comum';
}

function readStoredUserType(persistedState: unknown): UserType {
  if (
    typeof persistedState === 'object' &&
    persistedState !== null &&
    'userType' in persistedState
  ) {
    return normalizeUserType(persistedState.userType);
  }
  return 'comum';
}

/** Global app-level preferences persisted in local storage. */
export const useAppStore = createStore<AppState>(
  (set) => ({
    userType: 'comum',
    setUserType(next) {
      set({ userType: normalizeUserType(next) });
    },
  }),
  {
    persist: {
      name: 'famachapp.app',
      storage: 'local',
      version: 1,
      partialize: (state) => ({ userType: state.userType }),
      migrate: (persistedState) => ({
        userType: readStoredUserType(persistedState),
      }),
    },
  }
);

useAppStore.persist?.onFinishHydration(() => {
  const current = useAppStore.getState().userType;
  const normalized = normalizeUserType(current);
  if (current !== normalized) {
    useAppStore.setState({ userType: normalized });
  }
});
