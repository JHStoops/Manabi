/** The authoring tools that belong to no level of a course; each is a page, `/authoring/<tool>`. */
export const TOOLS = ['items', 'sentences', 'reports', 'pins'] as const;
export type Tool = (typeof TOOLS)[number];
