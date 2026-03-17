export interface ResourceItem {
  id: string;
  sectionId: string;
  type: 'file' | 'link';
  title: string;
  description: string | null;
  url: string | null;
  filePath: string | null;
  originalName: string | null;
  mimeType: string | null;
  size: number | null;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface ResourceSection {
  id: string;
  name: string;
  description: string | null;
  order: number;
  createdAt: string;
  updatedAt: string;
  items: ResourceItem[];
}
