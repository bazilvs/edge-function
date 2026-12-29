const ALLOWED_INDEXES = new Set([
  '/query-index.json',
  '/language-master/en/query-index.json',
  '/language-masters/en/query-index.json',
  '/design-block-master/en/query-index.json',
]);
 
function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': 'http://localhost:3000',
      'Vary': 'Origin',
    },
  });
}
export async function taggedListHandler(request) {
  if (request.method !== 'GET') {
    return jsonResponse(
      {
        success: false,
        error: 'Method not allowed',
      },
      405,
    );
  }
 
  try {
    const url = new URL(request.url);
 
    const index = url.searchParams.get('index')
      || '/language-master/en/query-index.json';
 
    if (!ALLOWED_INDEXES.has(index)) {
      return jsonResponse(
        {
          success: false,
          error: 'Unsupported query index',
        },
        400,
      );
    }
 
    const offset = Number(
      url.searchParams.get('offset') || 0,
    );
 
    const limit = Number(
      url.searchParams.get('limit') || 1000,
    );
 
    if (
      !Number.isInteger(offset)
      || offset < 0
      || !Number.isInteger(limit)
      || limit < 1
      || limit > 1000
    ) {
      return jsonResponse(
        {
          success: false,
          error: 'Invalid pagination parameters',
        },
        400,
      );
    }
 
    // Replace with the actual published EDS content origin.
    const origin = 'https://list-tags--tcs-corp--sradha-tcs.aem.live/language-master/en/query-index.json';
 
    const queryIndexUrl = new URL(index, origin);
 
    queryIndexUrl.searchParams.set(
      'offset',
      String(offset),
    );
 
    queryIndexUrl.searchParams.set(
      'limit',
      String(limit),
    );
 
    const response = await fetch(
      queryIndexUrl.toString(),
    );
 
    if (!response.ok) {
      return jsonResponse(
        {
          success: false,
          error: `Query index returned HTTP ${response.status}`,
        },
        502,
      );
    }
 
    const result = await response.json();
 
    if (!Array.isArray(result.data)) {
      return jsonResponse(
        {
          success: false,
          error: 'Invalid query-index response',
        },
        502,
      );
    }
 
    return jsonResponse({
      success: true,
      total: result.total || 0,
      offset: result.offset ?? offset,
      limit: result.limit ?? limit,
      data: result.data,
    });
  } catch {
    return jsonResponse(
      {
        success: false,
        error: 'Unable to retrieve query-index data',
      },
      502,
    );
  }
}