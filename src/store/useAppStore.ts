import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { AppStore, DataFilter, MapBounds, ChatSession } from '@/types';

// Define the store interface
interface AppState {
  // UI State
  sidebarOpen: boolean;
  theme: 'light' | 'dark' | 'system';
  
  // Map State
  selectedFloats: string[];
  mapBounds: MapBounds | null;
  mapCenter: [number, number];
  mapZoom: number;
  activeLayer: string;
  layerOpacity: Record<string, number>;
  
  // Data Filters
  activeFilters: DataFilter;
  
  // Chat State
  currentSession: ChatSession | null;
  chatSessions: ChatSession[];
  
  // Loading States
  isLoading: boolean;
  loadingStates: Record<string, boolean>;
  
  // Error State
  error: string | null;
  errors: Record<string, string>;
  
  // User Preferences
  preferences: {
    temperatureUnit: 'celsius' | 'fahrenheit' | 'kelvin';
    depthUnit: 'meters' | 'feet' | 'fathoms';
    dateFormat: string;
    autoRefresh: boolean;
    refreshInterval: number;
    maxDataPoints: number;
    defaultMapZoom: number;
    notifications: {
      newData: boolean;
      systemUpdates: boolean;
      aiInsights: boolean;
    };
  };
  
  // Recent Activity
  recentActivity: Array<{
    id: string;
    type: string;
    message: string;
    timestamp: Date;
    data?: any;
  }>;
}

interface AppActions {
  // UI Actions
  setSidebarOpen: (open: boolean) => void;
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  
  // Map Actions
  setSelectedFloats: (floats: string[]) => void;
  addSelectedFloat: (floatId: string) => void;
  removeSelectedFloat: (floatId: string) => void;
  clearSelectedFloats: () => void;
  setMapBounds: (bounds: MapBounds) => void;
  setMapCenter: (center: [number, number]) => void;
  setMapZoom: (zoom: number) => void;
  setActiveLayer: (layer: string) => void;
  setLayerOpacity: (layer: string, opacity: number) => void;
  
  // Filter Actions
  updateFilters: (filters: Partial<DataFilter>) => void;
  resetFilters: () => void;
  
  // Chat Actions
  setCurrentSession: (session: ChatSession | null) => void;
  addChatSession: (session: ChatSession) => void;
  updateChatSession: (sessionId: string, updates: Partial<ChatSession>) => void;
  removeChatSession: (sessionId: string) => void;
  clearChatSessions: () => void;
  
  // Loading Actions
  setLoading: (loading: boolean) => void;
  setLoadingState: (key: string, loading: boolean) => void;
  clearLoadingStates: () => void;
  
  // Error Actions
  setError: (error: string | null) => void;
  setErrorState: (key: string, error: string | null) => void;
  clearErrors: () => void;
  
  // Preferences Actions
  updatePreferences: (preferences: Partial<AppState['preferences']>) => void;
  resetPreferences: () => void;
  
  // Activity Actions
  addActivity: (activity: Omit<AppState['recentActivity'][0], 'id' | 'timestamp'>) => void;
  clearActivity: () => void;
  
  // Utility Actions
  reset: () => void;
}

// Default state values
const defaultFilters: DataFilter = {
  dateRange: {
    start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
    end: new Date(),
  },
  parameters: ['temperature', 'salinity'],
};

const defaultPreferences: AppState['preferences'] = {
  temperatureUnit: 'celsius',
  depthUnit: 'meters',
  dateFormat: 'YYYY-MM-DD HH:mm:ss',
  autoRefresh: true,
  refreshInterval: 300000, // 5 minutes
  maxDataPoints: 10000,
  defaultMapZoom: 2,
  notifications: {
    newData: true,
    systemUpdates: true,
    aiInsights: false,
  },
};

const initialState: AppState = {
  // UI State
  sidebarOpen: true,
  theme: 'system',
  
  // Map State
  selectedFloats: [],
  mapBounds: null,
  mapCenter: [20, 0], // Center of the world
  mapZoom: 2,
  activeLayer: 'temperature',
  layerOpacity: {
    temperature: 0.8,
    salinity: 0.8,
    oxygen: 0.8,
    floats: 1.0,
  },
  
  // Data Filters
  activeFilters: defaultFilters,
  
  // Chat State
  currentSession: null,
  chatSessions: [],
  
  // Loading States
  isLoading: false,
  loadingStates: {},
  
  // Error State
  error: null,
  errors: {},
  
  // User Preferences
  preferences: defaultPreferences,
  
  // Recent Activity
  recentActivity: [],
};

// Create the store
export const useAppStore = create<AppState & AppActions>()(
  persist(
    (set, get) => ({
      ...initialState,
      
      // UI Actions
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      setTheme: (theme) => set({ theme }),
      
      // Map Actions
      setSelectedFloats: (floats) => set({ selectedFloats: floats }),
      addSelectedFloat: (floatId) => set((state) => ({
        selectedFloats: [...new Set([...state.selectedFloats, floatId])]
      })),
      removeSelectedFloat: (floatId) => set((state) => ({
        selectedFloats: state.selectedFloats.filter(id => id !== floatId)
      })),
      clearSelectedFloats: () => set({ selectedFloats: [] }),
      setMapBounds: (bounds) => set({ mapBounds: bounds }),
      setMapCenter: (center) => set({ mapCenter: center }),
      setMapZoom: (zoom) => set({ mapZoom: zoom }),
      setActiveLayer: (layer) => set({ activeLayer: layer }),
      setLayerOpacity: (layer, opacity) => set((state) => ({
        layerOpacity: { ...state.layerOpacity, [layer]: opacity }
      })),
      
      // Filter Actions
      updateFilters: (filters) => set((state) => ({
        activeFilters: { ...state.activeFilters, ...filters }
      })),
      resetFilters: () => set({ activeFilters: defaultFilters }),
      
      // Chat Actions
      setCurrentSession: (session) => set({ currentSession: session }),
      addChatSession: (session) => set((state) => ({
        chatSessions: [session, ...state.chatSessions]
      })),
      updateChatSession: (sessionId, updates) => set((state) => ({
        chatSessions: state.chatSessions.map(session =>
          session.id === sessionId ? { ...session, ...updates } : session
        ),
        currentSession: state.currentSession?.id === sessionId
          ? { ...state.currentSession, ...updates }
          : state.currentSession
      })),
      removeChatSession: (sessionId) => set((state) => ({
        chatSessions: state.chatSessions.filter(session => session.id !== sessionId),
        currentSession: state.currentSession?.id === sessionId ? null : state.currentSession
      })),
      clearChatSessions: () => set({ chatSessions: [], currentSession: null }),
      
      // Loading Actions
      setLoading: (loading) => set({ isLoading: loading }),
      setLoadingState: (key, loading) => set((state) => ({
        loadingStates: { ...state.loadingStates, [key]: loading }
      })),
      clearLoadingStates: () => set({ loadingStates: {} }),
      
      // Error Actions
      setError: (error) => set({ error }),
      setErrorState: (key, error) => set((state) => ({
        errors: error ? { ...state.errors, [key]: error } : 
                Object.fromEntries(Object.entries(state.errors).filter(([k]) => k !== key))
      })),
      clearErrors: () => set({ error: null, errors: {} }),
      
      // Preferences Actions
      updatePreferences: (preferences) => set((state) => ({
        preferences: { ...state.preferences, ...preferences }
      })),
      resetPreferences: () => set({ preferences: defaultPreferences }),
      
      // Activity Actions
      addActivity: (activity) => set((state) => ({
        recentActivity: [
          {
            ...activity,
            id: `activity_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            timestamp: new Date(),
          },
          ...state.recentActivity.slice(0, 49) // Keep only last 50 activities
        ]
      })),
      clearActivity: () => set({ recentActivity: [] }),
      
      // Utility Actions
      reset: () => set(initialState),
    }),
    {
      name: 'floatchat-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        // Only persist certain parts of the state
        theme: state.theme,
        sidebarOpen: state.sidebarOpen,
        selectedFloats: state.selectedFloats,
        mapCenter: state.mapCenter,
        mapZoom: state.mapZoom,
        activeLayer: state.activeLayer,
        layerOpacity: state.layerOpacity,
        preferences: state.preferences,
        chatSessions: state.chatSessions,
        currentSession: state.currentSession, // Persist current session
      }),
    }
  )
);

// Selectors for computed values
export const useSelectedFloatsCount = () => useAppStore(state => state.selectedFloats.length);
export const useIsFloatSelected = (floatId: string) => 
  useAppStore(state => state.selectedFloats.includes(floatId));
export const useHasActiveFilters = () => 
  useAppStore(state => {
    const { activeFilters } = state;
    return (
      activeFilters.bounds !== undefined ||
      activeFilters.floatTypes !== undefined ||
      activeFilters.dataQuality !== undefined ||
      activeFilters.parameters.length > 2
    );
  });
export const useIsLoading = (key?: string) => 
  useAppStore(state => key ? state.loadingStates[key] || false : state.isLoading);
export const useError = (key?: string) => 
  useAppStore(state => key ? state.errors[key] || null : state.error);

// Action creators for complex operations
export const useAppActions = () => {
  const store = useAppStore();
  
  const toggleFloatSelection = (floatId: string) => {
    if (store.selectedFloats.includes(floatId)) {
      store.removeSelectedFloat(floatId);
    } else {
      store.addSelectedFloat(floatId);
    }
  };
  
  const selectFloatsInBounds = (bounds: MapBounds, floatIds: string[]) => {
    const floatsInBounds = floatIds.filter(id => {
      // This would need actual float coordinates to work properly
      // For now, just select all provided floats
      return true;
    });
    store.setSelectedFloats(floatsInBounds);
  };
  
  const applyQuickFilter = (filterType: 'last24h' | 'lastWeek' | 'lastMonth' | 'lastYear') => {
    const now = new Date();
    let startDate: Date;
    
    switch (filterType) {
      case 'last24h':
        startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case 'lastWeek':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'lastMonth':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case 'lastYear':
        startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
        break;
    }
    
    store.updateFilters({
      dateRange: { start: startDate, end: now }
    });
  };
  
  const createNewChatSession = (title?: string) => {
    const session: ChatSession = {
      id: `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      title: title || `Chat ${store.chatSessions.length + 1}`,
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    store.addChatSession(session);
    store.setCurrentSession(session);
    
    return session;
  };
  
  const logActivity = (type: string, message: string, data?: any) => {
    store.addActivity({ type, message, data });
  };
  
  return {
    toggleFloatSelection,
    selectFloatsInBounds,
    applyQuickFilter,
    createNewChatSession,
    logActivity,
  };
};

// Hook for managing map state
export const useMapStore = () => {
  const {
    mapBounds,
    mapCenter,
    mapZoom,
    activeLayer,
    layerOpacity,
    selectedFloats,
    setMapBounds,
    setMapCenter,
    setMapZoom,
    setActiveLayer,
    setLayerOpacity,
  } = useAppStore();
  
  return {
    mapBounds,
    mapCenter,
    mapZoom,
    activeLayer,
    layerOpacity,
    selectedFloats,
    setMapBounds,
    setMapCenter,
    setMapZoom,
    setActiveLayer,
    setLayerOpacity,
  };
};

// Hook for managing chat state
export const useChatStore = () => {
  const {
    currentSession,
    chatSessions,
    setCurrentSession,
    addChatSession,
    updateChatSession,
    removeChatSession,
    clearChatSessions,
  } = useAppStore();
  
  return {
    currentSession,
    chatSessions,
    setCurrentSession,
    addChatSession,
    updateChatSession,
    removeChatSession,
    clearChatSessions,
  };
};

export default useAppStore;
