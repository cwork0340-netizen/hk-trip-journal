/**
 * Lightweight Pure-JS JPEG EXIF Parser & Hong Kong Geo-Itinerary Recognizer
 * Extracts DateTimeOriginal and GPS coordinates without external dependencies,
 * then maps coordinates to iconic Hong Kong districts & landmarks.
 */
(function (global) {
  'use strict';

  const HK_SPOTS = [
    { name: '中環蘭芳園・擺花街', district: '中環 Central', lat: 22.2827, lon: 114.1538, radius: 0.45, vibe: '茶餐廳老字號' },
    { name: '中環大館・荷李活道', district: '中環 Central', lat: 22.2814, lon: 114.1541, radius: 0.5, vibe: '古蹟藝文建築' },
    { name: '中環 PMQ 元創方', district: '中環 Central', lat: 22.2835, lon: 114.1518, radius: 0.45, vibe: '設計選物聚落' },
    { name: '中環天星碼頭・IFC', district: '中環 Central', lat: 22.2869, lon: 114.1589, radius: 0.65, vibe: '港島海濱天際線' },
    { name: '中環叮叮車・德輔道中', district: '中環 Central', lat: 22.2820, lon: 114.1578, radius: 0.7, vibe: '百年電車街景' },
    { name: '上環文武廟・太平山街', district: '上環 Sheung Wan', lat: 22.2842, lon: 114.1498, radius: 0.7, vibe: '老香港咖啡巷弄' },
    { name: '堅尼地城海旁・新海旁街', district: '堅尼地城 Kennedy Town', lat: 22.2832, lon: 114.1277, radius: 1.1, vibe: '日落海景打卡' },
    { name: '太平山頂・凌霄閣', district: '太平山 The Peak', lat: 22.2712, lon: 114.1498, radius: 1.2, vibe: '俯瞰維港全景' },
    { name: '灣仔藍屋・利東街', district: '灣仔 Wan Chai', lat: 22.2752, lon: 114.1736, radius: 0.9, vibe: '老唐樓與美食' },
    { name: '銅鑼灣希慎・時代廣場', district: '銅鑼灣 Causeway Bay', lat: 22.2797, lon: 114.1837, radius: 1.0, vibe: '購物與繁華街景' },
    { name: '大坑小街・特色咖啡廳', district: '大坑 Tai Hang', lat: 22.2790, lon: 114.1920, radius: 0.65, vibe: '文青巷弄美食' },
    { name: '北角春秧街・叮叮車市集', district: '北角 North Point', lat: 22.2914, lon: 114.1995, radius: 0.9, vibe: '在地市井人文' },
    { name: '鰂魚涌怪獸大廈', district: '鰂魚涌 Quarry Bay', lat: 22.2841, lon: 114.2121, radius: 0.7, vibe: '電影感建築構圖' },
    { name: '尖沙咀維多利亞港・星光大道', district: '尖沙咀 Tsim Sha Tsui', lat: 22.2932, lon: 114.1743, radius: 0.8, vibe: '維港暮色與渡輪' },
    { name: '尖沙咀 K11 MUSEA', district: '尖沙咀 Tsim Sha Tsui', lat: 22.2943, lon: 114.1744, radius: 0.5, vibe: '當代藝術商場' },
    { name: '尖沙咀海港城・天星碼頭', district: '尖沙咀 Tsim Sha Tsui', lat: 22.2950, lon: 114.1687, radius: 0.7, vibe: '海港散步購物' },
    { name: '西九文化區・M+ 博物館', district: '西九龍 West Kowloon', lat: 22.3010, lon: 114.1592, radius: 1.0, vibe: '海濱草地與現代藝術' },
    { name: '佐敦澳洲牛奶公司・白加士街', district: '佐敦 Jordan', lat: 22.3046, lon: 114.1704, radius: 0.65, vibe: '經典燉奶與炒蛋' },
    { name: '油麻地廟街・美都餐室', district: '油麻地 Yau Ma Tei', lat: 22.3095, lon: 114.1703, radius: 0.75, vibe: '霓虹夜市煙火氣' },
    { name: '旺角女人街・朗豪坊', district: '旺角 Mong Kok', lat: 22.3189, lon: 114.1694, radius: 1.0, vibe: '港式街頭活力' },
    { name: '深水埗大南街・文青咖啡區', district: '深水埗 Sham Shui Po', lat: 22.3282, lon: 114.1628, radius: 1.1, vibe: '庶民美食與設計店' },
    { name: '九龍城・傳統餅店與泰菜', district: '九龍城 Kowloon City', lat: 22.3287, lon: 114.1897, radius: 1.1, vibe: '老派港味探索' },
    { name: '香港迪士尼樂園', district: '大嶼山 Lantau', lat: 22.3130, lon: 114.0413, radius: 2.0, vibe: '童話城堡煙火' },
    { name: '昂坪 360・天壇大佛', district: '大嶼山 Lantau', lat: 22.2540, lon: 113.9050, radius: 2.5, vibe: '纜車山海全景' },
    { name: '大澳漁村・棚屋水鄉', district: '大嶼山 Tai O', lat: 22.2535, lon: 113.8626, radius: 2.0, vibe: '水鄉日落風情' },
    { name: '赤柱美利樓・海濱市集', district: '赤柱 Stanley', lat: 22.2185, lon: 114.2102, radius: 1.8, vibe: '南區悠閒海風' },
    { name: '淺水灣海灘', district: '淺水灣 Repulse Bay', lat: 22.2367, lon: 114.1972, radius: 1.5, vibe: '港島南岸度假感' },
    { name: '香港國際機場', district: '赤鱲角 Airport', lat: 22.3080, lon: 113.9185, radius: 3.0, vibe: '啟程與歸途' }
  ];

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function matchHongKongLocation(lat, lon) {
    if (typeof lat !== 'number' || typeof lon !== 'number' || Number.isNaN(lat) || Number.isNaN(lon)) {
      return null;
    }
    let best = null;
    let minDist = Infinity;
    for (const spot of HK_SPOTS) {
      const d = haversineKm(lat, lon, spot.lat, spot.lon);
      if (d < minDist) {
        minDist = d;
        best = spot;
      }
    }
    if (best && minDist <= Math.max(best.radius, 2.2)) {
      return {
        location: best.name,
        district: best.district,
        vibe: best.vibe,
        distanceKm: Number(minDist.toFixed(2))
      };
    }
    // Check if generally inside Hong Kong bounding box
    if (lat >= 22.14 && lat <= 22.56 && lon >= 113.82 && lon <= 114.44) {
      return {
        location: best ? `${best.district.split(' ')[0]}周邊` : '香港市區',
        district: best ? best.district : '香港 Hong Kong',
        vibe: '香港城市散步',
        distanceKm: Number(minDist.toFixed(2))
      };
    }
    return null;
  }

  function classifyTimeSlot(dateObj) {
    if (!dateObj || Number.isNaN(dateObj.getTime())) return '日間行程';
    const h = dateObj.getHours();
    if (h >= 5 && h < 11) return '晨間散步';
    if (h >= 11 && h < 14) return '午間饗宴';
    if (h >= 14 && h < 17) return '午後漫遊';
    if (h >= 17 && h < 20) return '暮色黃金時刻';
    return '港島夜景';
  }

  function suggestShotType(vibe, dateObj) {
    const h = dateObj ? dateObj.getHours() : 12;
    if (h >= 19 || h < 5) return '夜景收尾';
    if (vibe && /茶餐廳|美食|燉奶|餅店|咖啡/.test(vibe)) return '美食特寫';
    if (vibe && /全景|海濱|渡輪|天際線/.test(vibe)) return '開場空鏡';
    return '散步街景';
  }

  function getString(view, start, length) {
    let out = '';
    for (let i = 0; i < length; i++) {
      const code = view.getUint8(start + i);
      if (code === 0) break;
      out += String.fromCharCode(code);
    }
    return out;
  }

  function readRational(view, offset, littleEndian) {
    const num = view.getUint32(offset, littleEndian);
    const den = view.getUint32(offset + 4, littleEndian);
    return den ? num / den : 0;
  }

  function dmsToDecimal(d, m, s, ref) {
    let val = d + m / 60 + s / 3600;
    if (ref === 'S' || ref === 'W') val = -val;
    return val;
  }

  function parseExifDate(str) {
    // Format: "YYYY:MM:DD HH:MM:SS"
    if (!str) return null;
    const match = str.trim().match(/^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
    if (!match) return null;
    const [, y, mo, d, h, mi, s] = match;
    const dt = new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  function parseJpegExif(arrayBuffer) {
    const result = { dateTime: null, lat: null, lon: null, camera: null };
    try {
      const view = new DataView(arrayBuffer);
      if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
        return result;
      }
      let offset = 2;
      const length = view.byteLength;
      while (offset + 4 < length) {
        const marker = view.getUint16(offset, false);
        offset += 2;
        if (marker === 0xffe1) {
          // APP1 EXIF
          if (getString(view, offset + 2, 4) !== 'Exif') {
            offset += view.getUint16(offset, false);
            continue;
          }
          const tiffStart = offset + 8;
          const littleEndian = view.getUint16(tiffStart, false) === 0x4949;
          const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
          const ifd0Start = tiffStart + firstIfdOffset;

          let exifIfdPointer = null;
          let gpsIfdPointer = null;

          const readIfd = (dirStart, onEntry) => {
            if (dirStart + 2 > length) return;
            const entries = view.getUint16(dirStart, littleEndian);
            for (let i = 0; i < entries; i++) {
              const entryOffset = dirStart + 2 + i * 12;
              if (entryOffset + 12 > length) break;
              const tag = view.getUint16(entryOffset, littleEndian);
              const type = view.getUint16(entryOffset + 2, littleEndian);
              const count = view.getUint32(entryOffset + 4, littleEndian);
              const valueOffset = entryOffset + 8;
              onEntry(tag, type, count, valueOffset);
            }
          };

          readIfd(ifd0Start, (tag, type, count, valueOffset) => {
            if (tag === 0x8769) {
              exifIfdPointer = tiffStart + view.getUint32(valueOffset, littleEndian);
            } else if (tag === 0x8825) {
              gpsIfdPointer = tiffStart + view.getUint32(valueOffset, littleEndian);
            } else if (tag === 0x0110 && type === 2) {
              const ptr = count > 4 ? tiffStart + view.getUint32(valueOffset, littleEndian) : valueOffset;
              if (ptr + count <= length) result.camera = getString(view, ptr, count).trim();
            } else if (tag === 0x0132 && type === 2 && !result.dateTime) {
              const ptr = tiffStart + view.getUint32(valueOffset, littleEndian);
              if (ptr + count <= length) result.dateTime = parseExifDate(getString(view, ptr, count));
            }
          });

          if (exifIfdPointer) {
            readIfd(exifIfdPointer, (tag, type, count, valueOffset) => {
              if ((tag === 0x9003 || tag === 0x9004) && type === 2) {
                const ptr = tiffStart + view.getUint32(valueOffset, littleEndian);
                if (ptr + count <= length) {
                  const parsed = parseExifDate(getString(view, ptr, count));
                  if (parsed) result.dateTime = parsed;
                }
              }
            });
          }

          if (gpsIfdPointer) {
            let latRef = 'N';
            let lonRef = 'E';
            let latVals = null;
            let lonVals = null;
            readIfd(gpsIfdPointer, (tag, type, count, valueOffset) => {
              if (tag === 0x0001) {
                latRef = getString(view, valueOffset, 2);
              } else if (tag === 0x0003) {
                lonRef = getString(view, valueOffset, 2);
              } else if (tag === 0x0002 && count === 3) {
                const ptr = tiffStart + view.getUint32(valueOffset, littleEndian);
                if (ptr + 24 <= length) {
                  latVals = [
                    readRational(view, ptr, littleEndian),
                    readRational(view, ptr + 8, littleEndian),
                    readRational(view, ptr + 16, littleEndian)
                  ];
                }
              } else if (tag === 0x0004 && count === 3) {
                const ptr = tiffStart + view.getUint32(valueOffset, littleEndian);
                if (ptr + 24 <= length) {
                  lonVals = [
                    readRational(view, ptr, littleEndian),
                    readRational(view, ptr + 8, littleEndian),
                    readRational(view, ptr + 16, littleEndian)
                  ];
                }
              }
            });
            if (latVals && lonVals) {
              result.lat = dmsToDecimal(latVals[0], latVals[1], latVals[2], latRef);
              result.lon = dmsToDecimal(lonVals[0], lonVals[1], lonVals[2], lonRef);
            }
          }
          break;
        } else if ((marker & 0xff00) !== 0xff00) {
          break;
        } else {
          offset += view.getUint16(offset, false);
        }
      }
    } catch (_) {
      // Non-JPEG or stripped EXIF; fallback gracefully
    }
    return result;
  }

  global.HKExif = {
    HK_SPOTS,
    parseJpegExif,
    matchHongKongLocation,
    classifyTimeSlot,
    suggestShotType
  };
})(window);
