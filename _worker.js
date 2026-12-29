/* ستادي ميشن — إيقاف مؤقت.
   بيرجّع صفحة الإيقاف لكل مسار، ومن غير أي تحويلات (عشان مفيش loop).
   عشان ترجّع الموقع: امسح الملف ده من الفرع. */
const NOTICE = "<!DOCTYPE html>\n<html lang=\"ar\" dir=\"rtl\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<meta name=\"robots\" content=\"noindex,nofollow\">\n<title>ستادي ميشن — متوقف مؤقتًا</title>\n<link rel=\"icon\" href=\"data:,\">\n<style>\n  :root{color-scheme:dark}\n  *{box-sizing:border-box}\n  body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;\n       background:#0C0507;color:#F2E9DC;\n       font-family:system-ui,-apple-system,\"Segoe UI\",Tahoma,sans-serif;line-height:1.7}\n  .box{max-width:520px;text-align:center}\n  h1{font-size:22px;margin:0 0 10px;font-weight:700;color:#E8C77E}\n  p{margin:0 0 12px;font-size:15px;color:#CDBFB0}\n  .small{font-size:13px;color:#9C8E80;margin-top:18px}\n</style>\n</head>\n<body>\n  <main class=\"box\">\n    <h1>الموقع متوقف مؤقتًا</h1>\n    <p>ستادي ميشن مش شغّال دلوقتي. وقّفناه مؤقتًا لحد ما نراجع المنصة.</p>\n    <p>مفيش حاجة اتحذفت: الحسابات والبيانات المحفوظة كلها موجودة زي ما هي.</p>\n    <p class=\"small\">لو رجّعنا المنصة هنبلغك على نفس اللينك ده.</p>\n  </main>\n</body>\n</html>\n";
export default {
  async fetch() {
    return new Response(NOTICE, {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'x-robots-tag': 'noindex, nofollow'
      }
    });
  }
};
