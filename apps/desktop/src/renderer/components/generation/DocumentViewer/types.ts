export interface ViewerItem {
  id: string;
  /** Shown in the viewer header and used in page alt text. */
  title: string;
  /** Image URL per page (SVG/blob/data), in reading order. */
  pages: string[];
}
