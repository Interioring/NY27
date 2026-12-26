import type { Rect, RenderMode, SceneData } from "./frame.ts";

/** What the player and the exporter need from a film's renderer. */
export interface FilmRenderer {
  /** Draw the closing invitation (the site address). On in the exported video only. */
  showInvite: boolean;
  setData(data: SceneData): void;
  resize(width: number, height: number, region?: Rect): void;
  /** Stage mode: words set beside the stage (canvas pixels), which the page's backdrop scene keeps out of; null for none. */
  keepClear?(aside: Rect | null): void;
  /** Stage mode: keep the film inside the stage box, with these rounded corners (canvas pixels); null to let it run free. */
  clipStage?(radius: number | null): void;
  /**
   * Stage mode: draw this look once off the page, so its first frame on the page is quick. True
   * means call again (it works in steps), a promise means call again once it settles, false means done.
   */
  warm?(look: string): boolean | Promise<void>;
  /**
   * Takes the data as `setData` does and makes what the first frame needs (its words measured, its sky), in
   * short pieces to be run in order: a page that has just opened gives each a task of its own.
   */
  opening?(data: SceneData): Array<() => void>;
  /** A pure function of the data and the time, so the page and the video are the same frames. */
  draw(t: number): void;
}

/**
 * One film: its renderer, its score and its timings. The player (`SceneCanvas`),
 * the greeting page and the MP4 exporter take one of these, so a new film is a
 * new `Film` and nothing else. The films are `midnightFilm` (src/midnight, the
 * site's New Year 2027 film), the New Year room film (src/newyear/film) and the
 * Diwali 2026 film (`./diwaliFilm.ts`, kept so Diwali links already sent still play).
 */
export interface Film {
  id: string;
  duration: number;
  /** Where a live stage settles. */
  stageSettle: number;
  /** A still frame with the whole greeting composed, for reduced motion. */
  stillFrame: number;
  create(canvas: HTMLCanvasElement, mode: RenderMode): FilmRenderer;
  /**
   * Waits for what the film is drawn with: its room, its pictures, its faces. A page goes on without what
   * can't be had. A "stage" doesn't wait for pictures: its sky shows until they come, behind the deck's still.
   * For a "video" a room or a picture that can't be had rejects: no video is better than one of an empty room.
   */
  loadFonts(data: SceneData, use?: "stage" | "video"): Promise<void>;
  /**
   * Makes one of the pictures this film's first frame is painted with, once its room is here: true
   * while there may be more. A page that has just opened calls it once a task.
   */
  prepare?(data: SceneData): boolean;
  /** The score for this greeting (a business's film may sound different: no fireworks). */
  renderMusic(data?: SceneData): Promise<AudioBuffer>;
}
