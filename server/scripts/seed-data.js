require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const mongoose = require('mongoose');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');

const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PREPARING', 'COMPLETED', 'CANCELLED'];

const CATEGORIES = [
  { name: 'أدوات التشخيص', isActive: true },
  { name: 'مواد الترميم', isActive: true },
  { name: 'أدوات الجراحة', isActive: true },
  { name: 'معدات التعقيم', isActive: true },
  { name: 'مواد الطباعة', isActive: true },
  { name: 'أدوات تقويم الأسنان', isActive: true },
  { name: 'مواد التبييض', isActive: true },
  { name: 'مستلزمات الوقاية', isActive: true },
  { name: 'أدوات التركيبات', isActive: true },
  { name: 'التخدير والأدوية', isActive: true },
];

const PRODUCTS_BY_CATEGORY = [
  {
    name: 'سنارة تشخيص (Explorer)',
    description: 'سنارة تشخيص طب الأسنان مستقيمة، حادة، مصنوعة من الفولاذ المقاوم للصدأ',
    sellingPrice: 12500,
    costPrice: 7000,
    stock: 45,
    isActive: true,
    categoryIndex: 0,
  },
  {
    name: 'مرآة فم مقاس 4',
    description: 'مرآة فم مع مقبض معدني، مقاس 4، عالية الوضوح',
    sellingPrice: 8500,
    costPrice: 4500,
    stock: 60,
    isActive: true,
    categoryIndex: 0,
  },
  {
    name: 'مسبار فترة (Periodontal Probe)',
    description: 'مسبار قياس الجيوب اللثوية مع تدرج بالميليمتر',
    sellingPrice: 18000,
    costPrice: 10000,
    stock: 25,
    isActive: true,
    categoryIndex: 0,
  },
  {
    name: 'حشوة كومبوزيت A2',
    description: 'مادة حشوات تجميلية بلون A2، عبوة 4 جرام، قوة عالية',
    sellingPrice: 45000,
    costPrice: 28000,
    stock: 30,
    isActive: true,
    categoryIndex: 1,
  },
  {
    name: 'مادة لاصقة (Bonding Agent)',
    description: 'عامل ربط سني عالمي، عبوة 5 مل',
    sellingPrice: 35000,
    costPrice: 20000,
    stock: 20,
    isActive: true,
    categoryIndex: 1,
  },
  {
    name: 'حشوة أملغم (Amalgam)',
    description: 'حشوة أملغم فضي، كبسولات، سريعة التصلب',
    sellingPrice: 28000,
    costPrice: 16000,
    stock: 40,
    isActive: true,
    categoryIndex: 1,
  },
  {
    name: 'كلابة خلع رحى علوية',
    description: 'كلابة خلع أسنان رحى علوية يمين ويسار، مقبض مريح',
    sellingPrice: 32000,
    costPrice: 18000,
    stock: 15,
    isActive: true,
    categoryIndex: 2,
  },
  {
    name: 'مشرط جراحي مقبض #3',
    description: 'مقبض مشرط جراحي مع شفرة معقمة',
    sellingPrice: 15000,
    costPrice: 8000,
    stock: 35,
    isActive: true,
    categoryIndex: 2,
  },
  {
    name: 'ملقط جراحي (Tissue Forceps)',
    description: 'ملقط أمساك الأنسجة مع أسنان، طول 15 سم',
    sellingPrice: 22000,
    costPrice: 12000,
    stock: 20,
    isActive: true,
    categoryIndex: 2,
  },
  {
    name: 'معقم بخاري (Autoclave)',
    description: 'جهاز تعقيم بالبخار عالي الضغط، سعة 18 لتر',
    sellingPrice: 450000,
    costPrice: 320000,
    stock: 5,
    isActive: true,
    categoryIndex: 3,
  },
  {
    name: 'محلول تعقيم بارد',
    description: 'محلول مطهر للأدوات الباردة، عبوة 1 لتر',
    sellingPrice: 18000,
    costPrice: 10000,
    stock: 50,
    isActive: true,
    categoryIndex: 3,
  },
  {
    name: 'قفازات فحص معقمة',
    description: 'قفازات فحص نترايل خالية من اللاتكس، مقاس M، عبوة 100 حبة',
    sellingPrice: 22000,
    costPrice: 14000,
    stock: 100,
    isActive: true,
    categoryIndex: 3,
  },
  {
    name: 'مادة طبعة ألجينات',
    description: 'مسحوق طبعة ألجينات عالي الجودة، نكهة الفراولة، عبوة 500 جرام',
    sellingPrice: 20000,
    costPrice: 11000,
    stock: 30,
    isActive: true,
    categoryIndex: 4,
  },
  {
    name: 'مادة طبعة سيليكون',
    description: 'سيليكون طبعة ثنائي المرحلة، مجموعة أساس + محفز',
    sellingPrice: 65000,
    costPrice: 42000,
    stock: 15,
    isActive: true,
    categoryIndex: 4,
  },
  {
    name: 'صينية طبعة مثقبة',
    description: 'صينية طبعة ستانلس ستيل مثقبة، مقاس متوسط',
    sellingPrice: 12000,
    costPrice: 6500,
    stock: 25,
    isActive: true,
    categoryIndex: 4,
  },
  {
    name: 'قوس تقويم نيكل تيتانيوم',
    description: 'قوس تقويم مرن نيكل تيتانيوم، مقاس 0.014 إنش',
    sellingPrice: 15000,
    costPrice: 8000,
    stock: 40,
    isActive: true,
    categoryIndex: 5,
  },
  {
    name: 'بracket تقويم معدني',
    description: 'قوس تقويم معدني روتيني، حزمة 20 حبة',
    sellingPrice: 25000,
    costPrice: 15000,
    stock: 35,
    isActive: true,
    categoryIndex: 5,
  },
  {
    name: 'جل تبييض كارباميد 16%',
    description: 'جل تبييض الأسنان كارباميد بروكسايد 16%، محقنة 3 مل',
    sellingPrice: 30000,
    costPrice: 18000,
    stock: 20,
    isActive: true,
    categoryIndex: 6,
  },
  {
    name: 'مصباح تبييض LED',
    description: 'مصباح تبييض أسنان محمول بتقنية LED، مع نظارة واقية',
    sellingPrice: 120000,
    costPrice: 75000,
    stock: 8,
    isActive: true,
    categoryIndex: 6,
  },
  {
    name: 'ستrips تبييض',
    description: 'شرائط تبييض أسنان يومية، 14 شريط للاستخدام المنزلي',
    sellingPrice: 25000,
    costPrice: 14000,
    stock: 30,
    isActive: true,
    categoryIndex: 6,
  },
  {
    name: 'فرشاة أسنان كهربائية',
    description: 'فرشاة أسنان كهربائية قابلة للشحن مع رؤوس تبديل',
    sellingPrice: 55000,
    costPrice: 35000,
    stock: 20,
    isActive: true,
    categoryIndex: 7,
  },
  {
    name: 'خيط أسنان شمعي',
    description: 'خيط أسنان شمعي من النايلون، عبوة 50 متر',
    sellingPrice: 5000,
    costPrice: 2500,
    stock: 80,
    isActive: true,
    categoryIndex: 7,
  },
  {
    name: 'غسول فم مطهر',
    description: 'غسول فم مطهر بالكلورهيكسيدين 0.12%، عبوة 250 مل',
    sellingPrice: 12000,
    costPrice: 6500,
    stock: 45,
    isActive: true,
    categoryIndex: 7,
  },
  {
    name: 'طقم أسنان كامل أكريليك',
    description: 'طقم أسنان كامل علوي وسفلي من الأكريليك عالي الجودة',
    sellingPrice: 250000,
    costPrice: 160000,
    stock: 10,
    isActive: true,
    categoryIndex: 8,
  },
  {
    name: 'تاج أسنان بورسلين',
    description: 'تاج أسنان بورسلين بالكامل، مقاس قياسي، لون A1',
    sellingPrice: 85000,
    costPrice: 50000,
    stock: 20,
    isActive: true,
    categoryIndex: 8,
  },
  {
    name: 'أسمنت زجاجي شاردي',
    description: 'أسمنت تثبيت زجاجي شاردي للتجان والجسور، عبوة 15 جرام',
    sellingPrice: 40000,
    costPrice: 25000,
    stock: 15,
    isActive: true,
    categoryIndex: 8,
  },
  {
    name: 'إبرة تخدير موضعي',
    description: 'إبرة تخدير موضعي طب الأسنان، عبوة 100 إبرة، مقاس 27G',
    sellingPrice: 18000,
    costPrice: 10000,
    stock: 60,
    isActive: true,
    categoryIndex: 9,
  },
  {
    name: 'مخدر موضعي أرتيكايين',
    description: 'مخدر موضعي أرتيكايين 4% مع أدرينالين 1:100000، عبوة 50 خرطوشة',
    sellingPrice: 55000,
    costPrice: 35000,
    stock: 25,
    isActive: true,
    categoryIndex: 9,
  },
  {
    name: 'مضاد حيوي أموكسيسيلين',
    description: 'أموكسيسيلين 500 ملجم، كبسولات، عبوة 30 كبسولة',
    sellingPrice: 8000,
    costPrice: 4000,
    stock: 100,
    isActive: true,
    categoryIndex: 9,
  },
];

const ORDERS_DATA = [
  {
    customerName: 'أحمد محمد',
    phoneNumber: '07701234567',
    city: 'بغداد',
    area: 'الكرادة',
    deliveryAddress: 'شارع أبو نؤاس، مجمع بغداد الطبي، عيادة 7',
    notes: 'يرجى الاتصال قبل التوصيل',
    status: 'PENDING',
  },
  {
    customerName: 'سارة جاسم',
    phoneNumber: '07801234567',
    city: 'البصرة',
    area: 'العراق الجديدة',
    deliveryAddress: 'حي الحسين، شارع 14، بناية 23، شقة 5',
    notes: '',
    status: 'CONFIRMED',
  },
  {
    customerName: 'د. علي حسن',
    phoneNumber: '07711223344',
    city: 'أربيل',
    area: 'عنكاوا',
    deliveryAddress: 'مركز عنكاوا الطبي، عيادة أسنان الطابق الثاني',
    notes: 'مستعجل',
    status: 'PREPARING',
  },
  {
    customerName: 'مريم خالد',
    phoneNumber: '07501234567',
    city: 'الموصل',
    area: 'اليموذقية',
    deliveryAddress: 'شارع النجفي، عيادة الأسنان الحديثة',
    notes: 'التوصيل بعد العصر',
    status: 'COMPLETED',
  },
  {
    customerName: 'محمد عبد الله',
    phoneNumber: '07605556677',
    city: 'النجف',
    area: 'الحي الجامعي',
    deliveryAddress: 'مجمع النجف الطبي، عيادة 12',
    notes: '',
    status: 'CANCELLED',
  },
  {
    customerName: 'نور صباح',
    phoneNumber: '07708889900',
    city: 'بغداد',
    area: 'المنصور',
    deliveryAddress: 'شارع 14 رمضان، عيادة الأسنان التجميلية',
    notes: 'طلب أدوات تقويم أسنان',
    status: 'PENDING',
  },
  {
    customerName: 'د. عمر سامي',
    phoneNumber: '07804443322',
    city: 'السليمانية',
    area: 'بازيان',
    deliveryAddress: 'شارع سالم، مركز بازيان الطبي',
    notes: '',
    status: 'COMPLETED',
  },
  {
    customerName: 'زينب علي',
    phoneNumber: '07706667788',
    city: 'كربلاء',
    area: 'العباسي',
    deliveryAddress: 'حي العباس، شارع 6، بناية 15',
    notes: 'الرجاء إرسال الفاتورة مع الطلب',
    status: 'PREPARING',
  },
];

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  // 1. Categories
  console.log('\n--- Seeding Categories ---');
  await Category.deleteMany({});
  const categories = await Category.insertMany(CATEGORIES);
  console.log(`Created ${categories.length} categories`);

  // 2. Products
  console.log('\n--- Seeding Products ---');
  await Product.deleteMany({});
  const products = PRODUCTS_BY_CATEGORY.map((p) => ({
    name: p.name,
    description: p.description,
    sellingPrice: p.sellingPrice,
    costPrice: p.costPrice,
    stock: p.stock,
    isActive: p.isActive,
    categoryId: categories[p.categoryIndex]._id,
  }));
  const insertedProducts = await Product.insertMany(products);
  console.log(`Created ${insertedProducts.length} products`);

  // 3. Orders
  console.log('\n--- Seeding Orders ---');
  await Order.deleteMany({});
  await OrderItem.deleteMany({});

  const orders = [];
  for (const o of ORDERS_DATA) {
    const itemsCount = randomInt(2, 5);
    const selectedProducts = [];
    const usedIndices = new Set();
    for (let i = 0; i < itemsCount; i++) {
      let idx;
      do {
        idx = randomInt(0, insertedProducts.length - 1);
      } while (usedIndices.has(idx));
      usedIndices.add(idx);
      selectedProducts.push(insertedProducts[idx]);
    }

    let totalAmount = 0;
    const orderItems = selectedProducts.map((p) => {
      const qty = randomInt(1, 3);
      const price = p.sellingPrice;
      totalAmount += price * qty;
      return {
        productId: p._id,
        productName: p.name,
        quantity: qty,
        sellingPrice: price,
        costPrice: p.costPrice,
      };
    });

    const order = await Order.create({
      customerName: o.customerName,
      phoneNumber: o.phoneNumber,
      city: o.city,
      area: o.area,
      deliveryAddress: o.deliveryAddress,
      notes: o.notes,
      status: o.status,
      totalAmount,
    });

    await OrderItem.insertMany(
      orderItems.map((item) => ({ ...item, orderId: order._id })),
    );

    orders.push(order);
  }

  console.log(`Created ${orders.length} orders`);

  // 4. OrderItems
  const itemCount = await OrderItem.countDocuments();
  console.log(`Created ${itemCount} order items`);

  // Summary
  console.log('\n========== Seed Summary ==========');
  console.log(`Categories: ${await Category.countDocuments()}`);
  console.log(`Products:   ${await Product.countDocuments()}`);
  console.log(`Orders:     ${await Order.countDocuments()}`);
  console.log(`OrderItems: ${await OrderItem.countDocuments()}`);

  const statusCounts = await Order.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);
  console.log('\nOrder Status Breakdown:');
  for (const s of ORDER_STATUSES) {
    const found = statusCounts.find((sc) => sc._id === s);
    console.log(`  ${s}: ${found ? found.count : 0}`);
  }

  console.log('\nSeed complete!');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
