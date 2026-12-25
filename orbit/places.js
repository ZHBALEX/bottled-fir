const baseStops=[
  ['青岛','Qingdao',36.0671,120.3826,8],
  ['首尔','Seoul',37.5665,126.9780,12.5],
  ['沈阳','Shenyang',41.8057,123.4315,16.5],
  ['北京','Beijing',39.9042,116.4074,21],
  ['新加坡','Singapore',1.3521,103.8198,32],
  ['新德里','New Delhi',28.6139,77.2090,42],
  ['波士顿','Boston',42.3601,-71.0589,66],
  ['华盛顿','Washington DC',38.9072,-77.0369,70],
  ['夏洛茨维尔','Charlottesville',38.0293,-78.4767,73.5],
  ['佛罗里达','Orlando',28.5383,-81.3792,78],
  ['加州大学洛杉矶分校','UCLA',34.0689,-118.4452,87],
  // Append only. Old card links keep the original numeric IDs.
  ['大连','Dalian',38.914,121.6147],
  ['衡阳','Hengyang',26.8932,112.5719],
  ['深圳','Shenzhen',22.5431,114.0579],
  ['珠海','Zhuhai',22.2707,113.5767],
  ['台北','Taipei',25.033,121.5654],
  ['休斯顿','Houston',29.7604,-95.3698],
  ['坦帕','Tampa',27.9506,-82.4572],
  ['明尼苏达双城','Minneapolis–Saint Paul',44.96,-93.18],
  ['纳什维尔','Nashville',36.1627,-86.7816],
  ['新泽西（普林斯顿）','Princeton, NJ',40.3573,-74.6672],
  ['理海大学','Lehigh University',40.6069,-75.3783],
  ['巴黎','Paris',48.8566,2.3522],
  ['伦敦','London',51.5074,-0.1278]
];
// Permanent additions: one [label, latitude, longitude] row per stop.
// Coordinates in degrees, east/north positive. Labels never appear on screen.
const extraStops=[
  // ['Paris',48.8566,2.3522],
];
