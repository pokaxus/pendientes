import { createContext, useContext } from 'react';

// { items, act, open, notify }
export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);
