/**
 * Application framework components (Sprint 1.4). Page + Workspace layout
 * primitives, the error system, and empty-state presets. PageHeader is
 * re-exported from the design system so modules get one import surface.
 */
export { PageHeader } from "@myos/ui";
export * from "./page";
export * from "./empty";
export * from "./error";
export * from "./workspace";
export { PageTabs, type PageTab } from "./page-tabs";
export { QuickStats } from "./quick-stats";
