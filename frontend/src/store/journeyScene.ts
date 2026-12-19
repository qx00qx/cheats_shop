import { create } from "zustand";

type JourneySceneState = {
  progress: number;
  pointerX: number;
  pointerY: number;
  routeIndex: number;
  reducedMotion: boolean;
  worldActive: boolean;
  traveling: boolean;
  setProgress: (progress: number) => void;
  setPointer: (x: number, y: number) => void;
  setRouteIndex: (routeIndex: number) => void;
  setReducedMotion: (reducedMotion: boolean) => void;
  setWorldActive: (worldActive: boolean) => void;
  setTraveling: (traveling: boolean) => void;
};

export const useJourneySceneStore = create<JourneySceneState>((set) => ({
  progress: 0,
  pointerX: 0,
  pointerY: 0,
  routeIndex: 0,
  reducedMotion: false,
  worldActive: false,
  traveling: false,
  setProgress: (progress) => set({ progress }),
  setPointer: (pointerX, pointerY) => set({ pointerX, pointerY }),
  setRouteIndex: (routeIndex) => set({ routeIndex }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setWorldActive: (worldActive) => set({ worldActive }),
  setTraveling: (traveling) => set({ traveling }),
}));
