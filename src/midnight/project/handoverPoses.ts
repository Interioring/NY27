/** A run of path-traced poses of a moving piece of linen (Handover Day), laid out row by row in one picture. */
export interface Poses {
  readonly url: string;
  /** Where every pose goes, in frame units. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** How the poses lie in the picture. */
  readonly cols: number;
  readonly n: number;
  /** Pose i is the cloth at `from + ((to - from) * i) / (n - 1)` seconds of the film. */
  readonly from: number;
  readonly to: number;
}
