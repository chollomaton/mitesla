'use strict';
// Synthetic map tile for browser tests only; no external provider calls or real map data.
// Route exactly the known OSM tile format, leaving all other errors visible.
async function mockMapTiles(page) {
  let requests = 0;
  await page.route(/^https:\/\/[abc]\.tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/, async route => {
    requests++;
    await route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#d5d9dc"/></svg>'});
  });
  return () => requests;
}
module.exports = {mockMapTiles};
