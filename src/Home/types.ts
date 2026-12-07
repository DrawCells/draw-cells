// A presentation as the home page lists it.
export interface HomePresentation {
  title: string;
  previewImage?: string;
  // When its frames, title or canvas size last changed (ISO 8601).
  updatedAt?: string;
}
