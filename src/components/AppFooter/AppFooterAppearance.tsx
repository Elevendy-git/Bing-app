import { createContext, useContext, type PropsWithChildren } from "react";

export type AppFooterAppearance = "standard" | "glass";

const AppFooterAppearanceContext = createContext<AppFooterAppearance>("standard");

/** Preview styling is shared without remounting the running prototype. */
export function AppFooterAppearanceProvider({ value, children }: PropsWithChildren<{ value: AppFooterAppearance }>) {
  return <AppFooterAppearanceContext.Provider value={value}>{children}</AppFooterAppearanceContext.Provider>;
}

export function useAppFooterAppearance(): AppFooterAppearance {
  return useContext(AppFooterAppearanceContext);
}
