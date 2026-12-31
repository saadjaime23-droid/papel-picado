export interface Cut { kind: string; x?: number; y?: number; size?: number; angle?: number; points?: [number, number][] }
export interface Sheet { fold: 'open' | 'half' | 'quarter'; edge: 'scallops' | 'points' | 'fringe' | 'waves'; cuts: Cut[] }

/** A sheet as a grid of pixels: 1 is paper, 0 is a hole. */
export class Paper { readonly width: number; readonly height: number; readonly scale: number; readonly data: Uint8Array; readonly left: number }

/** `<papel-picado text="VIVA"></papel-picado>` */
export class PapelPicado extends HTMLElement {
  /** A puff of air at a point of the window, with a speed in pixels per second. */
  blow(x: number, y: number, vx?: number, vy?: number): void;
}

/** Registers the tag with another name. The usual one is registered on import. */
export function define(name?: string): void;
export const COLORS: string[];
export const DESIGNS: Record<string, { field: string; edge: string }>;
export const LETTERS: string[];
export function hasLetter(character: string): boolean;
/** One of the ready-made designs. */
export function namedSheet(name: string): Paper;
export function letterSheet(character: string, options?: { field?: string; edge?: string }): Paper;
export function ownSheet(sheet: Sheet): Paper;
/** A sheet as a short text, and back. Text that is not a sheet gives `null`. */
export function encode(sheet: Sheet): string;
export function decode(text: string): Sheet | null;
/** An SVG file for a cutting machine. `width` is in millimetres. */
export function toSVG(paper: Paper, options?: { color?: string; width?: number }): string;
/** The sheet as a flat picture. */
export function picture(paper: Paper, color: string): HTMLCanvasElement;

declare global { interface HTMLElementTagNameMap { 'papel-picado': PapelPicado } }
