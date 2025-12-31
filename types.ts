export interface Episode {
  index: number;
  title: string;
  originalUrl: string;
  proxyUrl: string;
}

export interface VideoMetadata {
  bvId: string;
  baseTitle: string;
  totalEpisodes: number;
  // Full episode objects from backend
  episodes?: { title: string; url: string; bvid?: string }[];
  episodeTitles?: string[]; // Legacy
  originalUrl?: string;
}

export enum PlayerState {
  IDLE = 'IDLE',
  LOADING_METADATA = 'LOADING_METADATA',
  READY = 'READY',
  ERROR = 'ERROR'
}
