import { VideoMetadata } from "../types";

const parseBvId = (url: string): string | null => {
  const match = url.match(/(BV[a-zA-Z0-9]{10})/);
  return match ? match[1] : null;
};

export const fetchVideoMetadata = async (url: string): Promise<VideoMetadata> => {
  const bvId = parseBvId(url);
  if (!bvId) {
    throw new Error("Invalid Bilibili URL. Could not find BV ID.");
  }

  try {
    const apiUrl = `/api/bilibili?bvId=${bvId}`;
    console.log(`[biliService] Requesting: ${apiUrl}`);
    console.log(`[biliService] Full URL: ${new URL(apiUrl, window.location.origin).toString()}`);
    
    // Add cache busting and Accept header
    const response = await fetch(apiUrl, {
        headers: { 
            'Accept': 'application/json',
            'Cache-Control': 'no-cache'
        },
        cache: 'no-store'
    });
    console.log(`[biliService] Response Status: ${response.status}`);
    
    if (!response.ok) {
        const text = await response.text();
        console.error(`[biliService] Error Body:`, text);
        try {
           const errorData = JSON.parse(text);
           throw new Error(errorData.error || `Backend returned ${response.status}`);
        } catch (e) {
           throw new Error(`Backend returned ${response.status}: ${text.substring(0, 50)}...`);
        }
    }
    const data = await response.json();
    console.log(`[biliService] Data received:`, data);
    
    return {
        bvId: data.bvId,
        baseTitle: data.baseTitle,
        totalEpisodes: data.totalEpisodes,
        episodes: data.episodes, // Pass through the full list
        episodeTitles: data.episodeTitles,
        originalUrl: data.originalUrl
    };

  } catch (error) {
    console.error("Backend metadata fetch failed:", error);
    throw error;
  }
};
