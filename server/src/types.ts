export interface VideoRecord {
  id: string;
  title: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  /** Имя файла превью в uploads (jpeg), если было при загрузке */
  thumbFilename?: string;
  viewCount: number;
}
