
export default async function handler(req, res) {
  // Parsing query params in traditional Node.js Serverless function
  // "req.query" is automatically parsed by Vercel for legacy functions
  const bvId = req.query.bvId;

  if (!bvId) {
    return res.status(400).json({ error: 'Missing bvId' });
  }

  try {
    const biliUrl = `https://api.bilibili.com/x/web-interface/view?bvid=${bvId}`;
    console.log(`[Backend] Fetching Bilibili API: ${biliUrl}`);
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 second timeout

    const fetchResponse = await fetch(biliUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.bilibili.com/'
      },
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    console.log(`[Backend] Bilibili response status: ${fetchResponse.status}`);

    if (!fetchResponse.ok) {
        throw new Error(`Bilibili API responded with ${fetchResponse.status}`);
    }

    const data = await fetchResponse.json();
    console.log(`[Backend] API Code: ${data.code}`);

    if (data.code !== 0) {
      console.error(`[Backend] Bilibili API Error Code: ${data.code}, Message: ${data.message}`);
      return res.status(400).json({ error: data.message || 'Bilibili API error' });
    }

    const videoData = data.data;
    const title = videoData.title;
    
    // Handle "Collection" (Season) vs "Multi-Page" (Pages)
    let episodes = [];
    
    // Check for UGC Season (Collection)
    if (videoData.ugc_season && videoData.ugc_season.sections) {
        console.log(`[Backend] Parsing UGC Season sections...`);
        // Flatten all episodes
        const rawEpisodes = videoData.ugc_season.sections.flatMap(section => section.episodes || []);
        
        episodes = rawEpisodes.map(ep => ({
            title: ep.title,
            // Use specific BV if available (Collection usually has distinct bvid per episode)
            url: `https://www.bilibili.com/video/${ep.bvid || bvId}`,
            bvid: ep.bvid
        }));
        
    } else {
        // Fallback to standard Multi-Page Video (分P)
        const pages = videoData.pages || [];
        console.log(`[Backend] Found Multi-Page Video with ${pages.length} pages`);
        
        episodes = pages.map(p => ({
            title: p.part,
            url: `https://www.bilibili.com/video/${bvId}?p=${p.page}`,
            bvid: bvId
        }));
    }

    const responseData = {
      bvId,
      baseTitle: title,
      totalEpisodes: episodes.length,
      // For backward compatibility (optional)
      episodeTitles: episodes.map(e => e.title),
      // New: Full episode objects
      episodes: episodes,
      originalUrl: `https://www.bilibili.com/video/${bvId}`,
      isCollection: !!videoData.ugc_season
    };
    
    console.log(`[Backend] Returning response with ${episodes.length} episodes`);

    // Use legacy res.json() which is more stable in local vercel dev
    return res.status(200).json(responseData);

  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
}
