import sheet from "./sheet1.json";
import classData from "./class-scripts.json";
import type { ClassKey, ClassMeta, ScriptsByClass } from "./types";
import type { RawRow } from "./parse";

export const DEFAULT_SHEET1_ROWS = sheet.rows as RawRow[];
export const CLASS_META = classData.meta as Record<ClassKey, ClassMeta>;
export const DEFAULT_CLASS_SCRIPTS = classData.scripts as ScriptsByClass;
