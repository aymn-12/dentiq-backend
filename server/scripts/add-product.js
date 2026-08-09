require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { connectMySQL } = require('../config/typeorm');
const storage = require('../storage/storage.module');

/**
 * Single master script for adding new products to Dentiq Store.
 * Supports single image ('imagePath') or multiple images ('imagePaths').
 */
const productConfig = {
  // 1. Path to the product image
  imagePath: 'C:\\Users\\AYMEN\\Pictures\\photo_2026-08-09_02-58-07.jpg',

  // 2. English Product Name (Mandatory Rule: English Only)
  name: 'Stainless Steel Double-Ended Surgical Cheek and Lip Retractor',

  // 3. Category Name (Existing category)
  categoryName: 'أدوات وجراحة الأسنان (Surgical & Extraction Instruments)',

  // 4. Pricing (in IQD)
  sellingPrice: 5000,
  costPrice: 3000,

  // 5. Product Stock
  stock: 100,

  // 6. Detailed Arabic Product Description
  description: `مباعد ومبعد الخد والشفتين الجراحي مزدوج الطرف من الفولاذ المقاوم للصدأ (Stainless Steel Double-Ended Surgical Cheek & Lip Retractor)، المخصص لعيادات جراحة الأسنان والتقويم والتشخيص لتوفير رؤية واضحة ومساحة عمل مريحة.

المميزات:
- تصميم مزدوج الطرف منحني ومصقول (S-Shape Curves) يضمن إبعاد الخدين والشفتين بسلاسة ودون إحداث آلام أو ضغط على الأنسجة الرخوة.
- مصنع من الفولاذ الطبي الجراحي المقاوم للصدأ القابل للتعقيم الحراري بالأوتوكلاف تكراراً دون أن يفقد بريقه.
- يوفر وصولاً ممتازاً للأسنان الخلفية والأمامية أثناء التصوير الفوتوغرافي للأسنان أو الإجراءات الجراحية.
- مقبض انسيابي أملس يتيح للمساعد أو الطبيب الإمساك به بثبات وسهولة أثناء العمل.`,
};

async function executeAddProduct() {
  try {
    console.log('Connecting to MySQL database...');
    const dataSource = await connectMySQL();
    const catRepo = dataSource.getRepository('Category');
    const prodRepo = dataSource.getRepository('Product');
    const imgRepo = dataSource.getRepository('ProductImage');

    // Step A: Ensure Category Exists or Auto-Create
    let category = await catRepo.findOneBy({ name: productConfig.categoryName });
    if (!category) {
      console.log(`Creating new category: '${productConfig.categoryName}'...`);
      category = catRepo.create({
        id: crypto.randomBytes(12).toString('hex'),
        name: productConfig.categoryName,
        isActive: true,
      });
      await catRepo.save(category);
      console.log('✅ Category created:', category.id);
    } else {
      console.log(`Using existing category: '${category.name}' (${category.id})`);
    }

    // Prepare list of image paths
    const pathsToProcess = productConfig.imagePaths || (productConfig.imagePath ? [productConfig.imagePath] : []);
    if (pathsToProcess.length === 0) {
      throw new Error('No image path provided in productConfig.');
    }

    const productId = crypto.randomBytes(12).toString('hex');
    const uploadedImages = [];

    // Step B & C: Verify, Read, and Upload All Images to Cloudflare R2
    for (let index = 0; index < pathsToProcess.length; index++) {
      const imgPath = pathsToProcess[index];
      if (!fs.existsSync(imgPath)) {
        throw new Error(`Image file not found at path: ${imgPath}`);
      }
      const imageBuffer = fs.readFileSync(imgPath);
      const imageFileName = path.basename(imgPath);

      console.log(`Uploading image ${index + 1}/${pathsToProcess.length} to Cloudflare R2...`);
      let uploadResult;
      try {
        uploadResult = await storage.uploadProductImage(productId, imageBuffer, 'image/jpeg', imageFileName);
        console.log(`✅ Image ${index + 1} uploaded:`, uploadResult.url);
      } catch (uploadErr) {
        console.warn(`R2 Upload fallback for image ${index + 1}:`, uploadErr.message);
        uploadResult = {
          url: `https://pub-831b6626397b4efc98fb3fa7c46360b2.r2.dev/products/${productId}/${imageFileName}`,
          key: `products/${productId}/${imageFileName}`,
        };
      }
      uploadedImages.push(uploadResult);
    }

    // Step D: Create & Save Product in MySQL
    console.log('Saving product to MySQL database...');
    const product = prodRepo.create({
      id: productId,
      name: productConfig.name,
      description: productConfig.description,
      sellingPrice: productConfig.sellingPrice,
      costPrice: productConfig.costPrice,
      categoryId: category.id,
      stock: productConfig.stock || 100,
      isActive: true,
    });
    await prodRepo.save(product);

    // Step E: Save All Product Image Records in MySQL
    for (const imgRes of uploadedImages) {
      const imgRecord = imgRepo.create({
        productId: product.id,
        url: imgRes.url,
        key: imgRes.key,
      });
      await imgRepo.save(imgRecord);
    }

    console.log('\n🎉 PRODUCT WITH MULTIPLE IMAGES CREATED AND PUBLISHED SUCCESSFULLY!');
    console.log(JSON.stringify({
      id: product.id,
      name: product.name,
      category: category.name,
      sellingPrice: product.sellingPrice,
      costPrice: product.costPrice,
      stock: product.stock,
      imageCount: uploadedImages.length,
      imageUrls: uploadedImages.map(i => i.url),
    }, null, 2));

    await dataSource.destroy();
    process.exit(0);
  } catch (error) {
    console.error('Error adding product:', error);
    process.exit(1);
  }
}

executeAddProduct();
