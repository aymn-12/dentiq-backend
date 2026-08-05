const securityLogger = require('../utils/securityLogger');

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

/**
 * Send a mobile-optimized, ultra-clean email notification when a new order is placed.
 * Designed specifically for mobile screens (Gmail app) without table-crowding or broken text wrapping.
 */
async function sendOrderNotificationEmail(order, items = []) {
  const apiKey = process.env.BREVO_API_KEY;

  if (!apiKey) {
    securityLogger.warn('Brevo email skipped: BREVO_API_KEY is not configured');
    return false;
  }

  const notificationEmail = process.env.NOTIFICATION_EMAIL || 'dentiq190@gmail.com';
  const senderEmail = process.env.BREVO_SENDER_EMAIL || 'dentiq190@gmail.com';
  const senderName = process.env.BREVO_SENDER_NAME || 'Dentiq Store';

  const formattedTotal = (parseFloat(order.totalAmount) || 0).toLocaleString('ar-IQ');
  const shortOrderId = (order.id || '').substring(0, 8).toUpperCase();
  const orderDateStr = new Date().toLocaleString('ar-IQ', {
    timeZone: 'Asia/Baghdad',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const totalQuantity = items.reduce((sum, i) => sum + (parseInt(i.quantity) || 1), 0);

  // Mobile-optimized cards for items instead of wide crowded tables
  const itemsCardsHtml = items.map((item, index) => {
    const unitPriceNum = parseFloat(item.price || item.sellingPrice) || 0;
    const qtyNum = parseInt(item.quantity) || 1;
    const itemTotalNum = unitPriceNum * qtyNum;

    const unitPriceFormatted = unitPriceNum.toLocaleString('ar-IQ');
    const itemTotalFormatted = itemTotalNum.toLocaleString('ar-IQ');

    return `
      <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; margin-bottom: 10px; box-shadow: 0 1px 2px rgba(0,0,0,0.03);">
        <div style="font-size: 14px; font-weight: 700; color: #0f172a; line-height: 1.4; margin-bottom: 8px;">
          ${index + 1}. ${item.productName}
        </div>
        <div style="background: #f8fafc; padding: 8px 10px; border-radius: 6px; font-size: 13px; color: #334155; display: block;">
          <span style="display: inline-block; margin-left: 12px;">الكمية: <strong style="color: #0284c7; background: #e0f2fe; padding: 2px 6px; border-radius: 4px;">${qtyNum}×</strong></span>
          <span style="display: inline-block; margin-left: 12px;">سعر القطعة: ${unitPriceFormatted} د.ع</span>
          <span style="display: inline-block; font-weight: 700; color: #0f172a;">المجموع: ${itemTotalFormatted} د.ع</span>
        </div>
      </div>
    `;
  }).join('');

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>طلب جديد - Dentiq Store</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 10px 6px; color: #0f172a; }
        .box { max-width: 500px; margin: 0 auto; background: #ffffff; border-radius: 14px; overflow: hidden; border: 1px solid #cbd5e1; }
        .top-banner { background: #0f172a; color: #ffffff; padding: 18px 16px; text-align: center; }
        .title { margin: 0; font-size: 20px; font-weight: 800; color: #ffffff; }
        .sub { margin: 4px 0 0 0; font-size: 12px; color: #94a3b8; }
        .body-content { padding: 16px 14px; }
        
        .section-card { background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; margin-bottom: 14px; }
        .section-head { font-size: 14px; font-weight: 800; color: #1e3a8a; margin-bottom: 10px; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px; }
        
        .info-row { margin-bottom: 8px; font-size: 13px; line-height: 1.5; color: #334155; }
        .info-row:last-child { margin-bottom: 0; }
        .lbl { color: #64748b; font-weight: 600; }
        .val { color: #0f172a; font-weight: 700; }
        .phone { color: #2563eb; text-decoration: none; font-weight: 800; background: #eff6ff; padding: 2px 6px; border-radius: 4px; display: inline-block; }

        .total-card { background: #1e1b4b; color: #ffffff; border-radius: 10px; padding: 16px; text-align: center; margin-top: 10px; }
        .total-title { font-size: 12px; color: #c7d2fe; font-weight: 600; margin-bottom: 4px; }
        .total-amount { font-size: 22px; font-weight: 900; color: #38bdf8; }

        .footer { text-align: center; padding: 12px; font-size: 11px; color: #64748b; background: #f8fafc; border-top: 1px solid #e2e8f0; }
      </style>
    </head>
    <body>
      <div class="box">
        <!-- Top Banner -->
        <div class="top-banner">
          <h1 class="title">📦 وصلك طلب جديد</h1>
          <p class="sub">رقم الطلب: #${shortOrderId} &nbsp;•&nbsp; ${orderDateStr}</p>
        </div>

        <!-- Body -->
        <div class="body-content">
          
          <!-- Customer Info -->
          <div class="section-card">
            <div class="section-head">👤 معلومات الزبون والتوصيل</div>
            
            <div class="info-row">
              <span class="lbl">الاسم:</span> <span class="val">${order.customerName}</span>
            </div>
            
            <div class="info-row">
              <span class="lbl">الهاتف:</span> <a href="tel:${order.phoneNumber}" class="phone">📞 ${order.phoneNumber}</a>
            </div>
            
            <div class="info-row">
              <span class="lbl">العنوان:</span> <span class="val">${order.city} - ${order.area}</span>
            </div>
            
            <div class="info-row">
              <span class="lbl">تفاصيل العنوان:</span> <span class="val">${order.deliveryAddress}</span>
            </div>
            
            ${order.notes ? `
            <div class="info-row" style="margin-top: 6px; background: #fffbeb; padding: 6px 8px; border-radius: 6px; border: 1px solid #fef3c7;">
              <span class="lbl" style="color: #b45309;">📝 ملاحظات:</span> <span class="val" style="color: #92400e;">${order.notes}</span>
            </div>
            ` : ''}
          </div>

          <!-- Products List -->
          <div style="margin-bottom: 14px;">
            <div style="font-size: 14px; font-weight: 800; color: #0f172a; margin-bottom: 10px; padding-right: 4px;">
              🛒 المواد المطلوبة (${totalQuantity} قطعة):
            </div>
            ${itemsCardsHtml}
          </div>

          <!-- Total Summary -->
          <div class="total-card">
            <div class="total-title">إجمالي المبلغ المطلوب تحصيله</div>
            <div class="total-amount">${formattedTotal} د.ع</div>
          </div>

        </div>

        <!-- Footer -->
        <div class="footer">
          تنبيهات متجر Dentiq تلقائية
        </div>
      </div>
    </body>
    </html>
  `;

  const payload = {
    sender: {
      name: senderName,
      email: senderEmail,
    },
    to: [
      {
        email: notificationEmail,
        name: 'Admin',
      },
    ],
    subject: `📦 طلب جديد: ${order.customerName} (${formattedTotal} د.ع)`,
    htmlContent,
  };

  try {
    const response = await fetch(BREVO_API_URL, {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      const data = await response.json();
      securityLogger.info('Brevo notification email sent successfully', { messageId: data.messageId, orderId: order.id });
      return true;
    } else {
      const errorData = await response.json().catch(() => ({}));
      securityLogger.error('Brevo API email failed', { status: response.status, error: errorData, orderId: order.id });
      return false;
    }
  } catch (error) {
    securityLogger.error('Error sending Brevo email', { error: error.message, orderId: order.id });
    return false;
  }
}

module.exports = { sendOrderNotificationEmail };
