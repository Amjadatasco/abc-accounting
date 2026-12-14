export default async function handler(req, res) {
  try {
    const response = await fetch('https://sp-today.com/currency/us-dollar', {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (!response.ok) {
      return res.status(502).json({ success: false, error: `HTTP ${response.status}` });
    }
    const html = await response.text();
    let rate = null;

    const sellCard = html.match(/بيع<\/p>\s*<p[^>]*>\s*<span[^>]*>([\d.,]+)<\/span>\s*<span[^>]*>ل\.س جديدة<\/span>/i);
    if (sellCard && sellCard[1]) {
      const val = parseFloat(sellCard[1].replace(/,/g, ''));
      if (!isNaN(val) && val > 0 && val < 2000) rate = val;
    }
    if (!rate) {
      const rowMatch = html.match(/1(?:<!--\s*-->|\s)*USD<\/td>\s*<td[^>]*>[\d.,]+(?:<!--\s*-->|\s)*ل\.س جديدة<\/td>\s*<td[^>]*>([\d.,]+)(?:<!--\s*-->|\s)*ل\.س جديدة<\/td>/i);
      if (rowMatch && rowMatch[1]) {
        const val = parseFloat(rowMatch[1].replace(/,/g, ''));
        if (!isNaN(val) && val > 0 && val < 2000) rate = val;
      }
    }

    if (!rate) {
      return res.status(502).json({ success: false, error: 'تعذر قراءة سعر المبيع بالليرة الجديدة' });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ success: true, rate });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || 'Fetch error' });
  }
}
