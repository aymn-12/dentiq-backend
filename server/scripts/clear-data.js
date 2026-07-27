/**
 * clear-data.js
 *
 * Deletes all business data from the database while preserving user/account
 * records (AdminUser collection).
 *
 * Usage:
 *   node scripts/clear-data.js              # interactive confirmation prompt
 *   node scripts/clear-data.js --force       # skip prompt (for automation)
 *
 * Safety:
 *   - NEVER touches the `adminusers` collection
 *   - Prints counts before and after for every collection
 *   - Requires --force flag or stdin confirmation
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');

// All non-user models — imported to register schemas so we can delete via their native collection
const Category = require('../models/Category');
const Product = require('../models/Product');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const MonthlySummary = require('../models/MonthlySummary');
const AdminUser = require('../models/AdminUser');

const COLLECTIONS = [
  { name: 'OrderItem',        model: OrderItem,        label: 'عناصر الطلبات (OrderItem)' },
  { name: 'Order',            model: Order,            label: 'الطلبات (Order)' },
  { name: 'MonthlySummary',   model: MonthlySummary,   label: 'الملخص الشهري (MonthlySummary)' },
  { name: 'Product',          model: Product,          label: 'المنتجات (Product)' },
  { name: 'Category',         model: Category,         label: 'الأقسام (Category)' },
];

async function main() {
  await connectDB();

  console.log('\n═══════════════════════════════════════════');
  console.log('   أداة مسح بيانات المتجر');
  console.log('═══════════════════════════════════════════\n');

  // --- Snapshot counts before deletion ---
  const before = {};
  for (const c of COLLECTIONS) {
    before[c.name] = await c.model.countDocuments();
    console.log(`  ${before[c.name].toString().padStart(5)}  ${c.label}`);
  }
  const adminBefore = await AdminUser.countDocuments();
  console.log(`  ${adminBefore.toString().padStart(5)}  حسابات المسؤولين (AdminUser) — ⚠️  محفوظة`);

  const totalDeletable = Object.values(before).reduce((a, b) => a + b, 0);
  console.log(`\n  إجمالي السجلات المقرر حذفها: ${totalDeletable}`);

  if (adminBefore === 0) {
    console.log('\n  ⚠️  تحذير: لا يوجد أي حساب مسؤول في قاعدة البيانات!');
    console.log('  سيتم إبقاء المجموعة فارغة — لن يتم إنشاء أي حساب.');
  }

  // --- Safety guard ---
  const force = process.argv.includes('--force');
  if (!force) {
    console.log('\n  ⚠️  هذا الإجراء سيقوم بحذف جميع بيانات المتجر.');
    console.log('  حسابات المسؤولين (AdminUser) لن تتأثر.');
    console.log('\n  اكتب "نعم" للمتابعة أو أي شيء آخر للإلغاء:');

    const answer = await new Promise((resolve) => {
      process.stdin.once('data', (data) => resolve(data.toString().trim()));
    });

    if (answer !== 'نعم') {
      console.log('\n  ❌ تم إلغاء العملية.');
      await disconnectDB();
      process.exit(0);
    }
  } else {
    console.log('\n  --force detected, proceeding without confirmation.');
  }

  console.log('\n  جاري الحذف...\n');

  // --- Deletion in dependency order ---
  let totalDeleted = 0;
  const deleted = {};
  for (const c of COLLECTIONS) {
    const count = before[c.name];
    if (count > 0) {
      await c.model.deleteMany({});
    }
    deleted[c.name] = count;
    totalDeleted += count;
    console.log(`  ✓ ${deleted[c.name].toString().padStart(5)}  ${c.label}`);
  }

  // --- Final verification ---
  console.log('\n  ─── التحقق النهائي ───');
  let allClean = true;
  for (const c of COLLECTIONS) {
    const remaining = await c.model.countDocuments();
    const ok = remaining === 0;
    console.log(`  ${ok ? '✓' : '✗'} ${c.name.padEnd(16)} → ${remaining} سجل`);
    if (!ok) allClean = false;
  }

  const adminAfter = await AdminUser.countDocuments();
  const usersOk = adminAfter === adminBefore;
  console.log(`  ${usersOk ? '✓' : '✗'} AdminUser              → ${adminAfter} سجل (${usersOk ? 'لم يتغير' : '⚠️  تغير!'})`);

  // --- Summary ---
  console.log(`\n  ─── الملخص ───`);
  console.log(`  تم حذف ${totalDeleted} سجل من ${COLLECTIONS.length} مجموعات.`);
  console.log(`  حسابات المسؤولين: ${adminAfter} (محفوظة بالكامل).`);

  if (allClean && usersOk) {
    console.log('\n  ✅ تم مسح البيانات بنجاح.');
  } else {
    console.log('\n  ⚠️  حدث خطأ أثناء المسح — تحقق من الأرقام أعلاه.');
  }

  await disconnectDB();
  process.exit(allClean && usersOk ? 0 : 1);
}

main().catch((err) => {
  console.error('  ❌ خطأ:', err.message);
  process.exit(1);
});
