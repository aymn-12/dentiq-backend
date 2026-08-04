require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { connectMySQL } = require('../config/typeorm');

async function importJsonData() {
  try {
    console.log('Connecting to MySQL via TypeORM...');
    const dataSource = await connectMySQL();
    console.log('Connected to MySQL successfully.');

    const exportsDir = path.join(__dirname, '../../exports');

    // 1. Categories
    const catFile = path.join(exportsDir, 'categories.json');
    if (fs.existsSync(catFile)) {
      const categories = JSON.parse(fs.readFileSync(catFile, 'utf8'));
      console.log(`Importing ${categories.length} categories...`);
      const catRepo = dataSource.getRepository('Category');
      for (const item of categories) {
        await catRepo.save({
          id: item._id,
          name: item.name,
          isActive: item.isActive !== undefined ? item.isActive : true,
          createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
          updatedAt: item.updatedAt ? new Date(item.updatedAt) : new Date(),
        });
      }
      console.log('Categories imported successfully.');
    }

    // 2. AdminUsers
    const adminFile = path.join(exportsDir, 'adminusers.json');
    if (fs.existsSync(adminFile)) {
      const admins = JSON.parse(fs.readFileSync(adminFile, 'utf8'));
      console.log(`Importing ${admins.length} admin users...`);
      const adminRepo = dataSource.getRepository('AdminUser');
      for (const item of admins) {
        await adminRepo.save({
          id: item._id,
          name: item.name || '',
          email: item.email,
          passwordHash: item.passwordHash,
          role: item.role || 'ADMIN',
          refreshToken: item.refreshToken || null,
          attempts: item.attempts || 0,
          lockUntil: item.lockUntil ? new Date(item.lockUntil) : null,
          createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
          updatedAt: item.updatedAt ? new Date(item.updatedAt) : new Date(),
        });
      }
      console.log('Admin users imported successfully.');
    }

    // 3. Products & ProductImages
    const prodFile = path.join(exportsDir, 'products.json');
    if (fs.existsSync(prodFile)) {
      const products = JSON.parse(fs.readFileSync(prodFile, 'utf8'));
      console.log(`Importing ${products.length} products...`);
      const prodRepo = dataSource.getRepository('Product');
      const imgRepo = dataSource.getRepository('ProductImage');

      for (const item of products) {
        const prod = await prodRepo.save({
          id: item._id,
          name: item.name,
          description: item.description || '',
          sellingPrice: item.sellingPrice || 0,
          costPrice: item.costPrice || 0,
          categoryId: item.categoryId || null,
          stock: item.stock || 0,
          isActive: item.isActive !== undefined ? item.isActive : true,
          createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
          updatedAt: item.updatedAt ? new Date(item.updatedAt) : new Date(),
        });

        if (Array.isArray(item.images)) {
          for (const img of item.images) {
            await imgRepo.save({
              productId: prod.id,
              url: img.url,
              key: img.key,
              createdAt: img.createdAt ? new Date(img.createdAt) : new Date(),
            });
          }
        }
      }
      console.log('Products imported successfully.');
    }

    // 4. Orders
    const orderFile = path.join(exportsDir, 'orders.json');
    if (fs.existsSync(orderFile)) {
      const orders = JSON.parse(fs.readFileSync(orderFile, 'utf8'));
      console.log(`Importing ${orders.length} orders...`);
      const orderRepo = dataSource.getRepository('Order');
      for (const item of orders) {
        await orderRepo.save({
          id: item._id,
          customerName: item.customerName,
          phoneNumber: item.phoneNumber,
          deliveryAddress: item.deliveryAddress,
          city: item.city,
          area: item.area,
          notes: item.notes || '',
          status: item.status || 'PENDING',
          totalAmount: item.totalAmount || 0,
          createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
          updatedAt: item.updatedAt ? new Date(item.updatedAt) : new Date(),
        });
      }
      console.log('Orders imported successfully.');
    }

    // 5. OrderItems
    const itemFile = path.join(exportsDir, 'orderitems.json');
    if (fs.existsSync(itemFile)) {
      const orderItems = JSON.parse(fs.readFileSync(itemFile, 'utf8'));
      console.log(`Importing ${orderItems.length} order items...`);
      const itemRepo = dataSource.getRepository('OrderItem');
      const prodRepo = dataSource.getRepository('Product');
      
      const existingProducts = await prodRepo.find({ select: { id: true } });
      const existingProdIds = new Set(existingProducts.map(p => p.id));

      for (const item of orderItems) {
        const validProductId = (item.productId && existingProdIds.has(item.productId)) ? item.productId : null;

        await itemRepo.save({
          id: item._id,
          orderId: item.orderId,
          productId: validProductId,
          productName: item.productName,
          quantity: item.quantity,
          sellingPrice: item.sellingPrice,
          costPrice: item.costPrice || 0,
        });
      }
      console.log('Order items imported successfully.');
    }

    // 6. MonthlySummaries
    const summaryFile = path.join(exportsDir, 'monthlysummaries.json');
    if (fs.existsSync(summaryFile)) {
      const summaries = JSON.parse(fs.readFileSync(summaryFile, 'utf8'));
      console.log(`Importing ${summaries.length} monthly summaries...`);
      const summaryRepo = dataSource.getRepository('MonthlySummary');
      for (const item of summaries) {
        await summaryRepo.save({
          id: item._id,
          month: item.month,
          year: item.year,
          totalOrders: item.totalOrders || 0,
          pendingOrders: item.pendingOrders || 0,
          confirmedOrders: item.confirmedOrders || 0,
          preparingOrders: item.preparingOrders || 0,
          completedOrders: item.completedOrders || 0,
          cancelledOrders: item.cancelledOrders || 0,
          totalSales: item.totalSales || 0,
          totalCosts: item.totalCosts || 0,
          totalProfit: item.totalProfit || 0,
          totalProducts: item.totalProducts || 0,
          activeProducts: item.activeProducts || 0,
          outOfStockProducts: item.outOfStockProducts || 0,
          archivedAt: item.archivedAt ? new Date(item.archivedAt) : null,
        });
      }
      console.log('Monthly summaries imported successfully.');
    }

    console.log('\n🎉 ALL DATA HAS BEEN SUCCESSFULLY IMPORTED TO MYSQL VIA TYPEORM!');
    await dataSource.destroy();
    process.exit(0);
  } catch (error) {
    console.error('Error importing data to MySQL:', error);
    process.exit(1);
  }
}

importJsonData();
