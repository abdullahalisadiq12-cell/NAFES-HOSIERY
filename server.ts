import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { initialProducts, initialCategories, initialStoreSettings, initialOrders, initialCustomers, initialReviews } from './src/data/initialData';
import { Product, Category, StoreSettings, Order, Customer, Review } from './src/types';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // In-memory data store initialized with default catalog & settings
  let products: Product[] = [...initialProducts];
  let categories: Category[] = [...initialCategories];
  let storeSettings: StoreSettings = { ...initialStoreSettings };
  let orders: Order[] = [...initialOrders];
  let customers: Customer[] = [...initialCustomers];
  let reviews: Review[] = [...initialReviews];

  // API Routes

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', store: storeSettings.storeName });
  });

  // STORE SETTINGS
  app.get('/api/settings', (req, res) => {
    res.json(storeSettings);
  });

  app.put('/api/settings', (req, res) => {
    storeSettings = { ...storeSettings, ...req.body };
    res.json({ success: true, settings: storeSettings });
  });

  // PRODUCTS API (FULL CRUD)
  app.get('/api/products', (req, res) => {
    const { category, search, minPrice, maxPrice, featured } = req.query;
    let filtered = [...products];

    if (category && typeof category === 'string' && category !== 'All') {
      filtered = filtered.filter(p => p.category.toLowerCase() === category.toLowerCase());
    }

    if (search && typeof search === 'string') {
      const q = search.toLowerCase();
      filtered = filtered.filter(p => 
        p.name.toLowerCase().includes(q) || 
        p.description.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    }

    if (featured === 'true') {
      filtered = filtered.filter(p => p.isFeatured);
    }

    if (minPrice && !isNaN(Number(minPrice))) {
      filtered = filtered.filter(p => p.sellingPrice >= Number(minPrice));
    }

    if (maxPrice && !isNaN(Number(maxPrice))) {
      filtered = filtered.filter(p => p.sellingPrice <= Number(maxPrice));
    }

    res.json(filtered);
  });

  app.post('/api/products', (req, res) => {
    const newProduct: Product = {
      id: 'prod-' + Date.now(),
      name: req.body.name || 'New Product',
      sku: req.body.sku || 'NH-SKU-' + Math.floor(1000 + Math.random() * 9000),
      category: req.body.category || 'Vests',
      description: req.body.description || '',
      sellingPrice: Number(req.body.sellingPrice) || 0,
      wholesalePrice: Number(req.body.wholesalePrice) || 0,
      discountPrice: req.body.discountPrice ? Number(req.body.discountPrice) : undefined,
      images: Array.isArray(req.body.images) && req.body.images.length > 0 
        ? req.body.images 
        : ['https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?q=80&w=800&auto=format&fit=crop'],
      sizes: Array.isArray(req.body.sizes) ? req.body.sizes : ['Free Size'],
      colors: Array.isArray(req.body.colors) ? req.body.colors : ['White'],
      stockQuantity: Number(req.body.stockQuantity) || 100,
      isFeatured: Boolean(req.body.isFeatured),
      isActive: req.body.isActive !== undefined ? Boolean(req.body.isActive) : true,
      rating: 5.0,
      reviewsCount: 1,
      createdAt: new Date().toISOString()
    };

    products.unshift(newProduct);
    res.status(201).json(newProduct);
  });

  app.put('/api/products/:id', (req, res) => {
    const { id } = req.params;
    const index = products.findIndex(p => p.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'Product not found' });
    }

    products[index] = {
      ...products[index],
      ...req.body,
      sellingPrice: Number(req.body.sellingPrice ?? products[index].sellingPrice),
      wholesalePrice: Number(req.body.wholesalePrice ?? products[index].wholesalePrice),
      stockQuantity: Number(req.body.stockQuantity ?? products[index].stockQuantity),
    };

    res.json(products[index]);
  });

  app.delete('/api/products/:id', (req, res) => {
    const { id } = req.params;
    products = products.filter(p => p.id !== id);
    res.json({ success: true, message: 'Product deleted successfully' });
  });

  // CATEGORIES API
  app.get('/api/categories', (req, res) => {
    res.json(categories);
  });

  app.post('/api/categories', (req, res) => {
    const newCat: Category = {
      id: 'cat-' + Date.now(),
      name: req.body.name,
      slug: req.body.name.toLowerCase().replace(/\s+/g, '-'),
      description: req.body.description || '',
      image: req.body.image || 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?q=80&w=800&auto=format&fit=crop'
    };
    categories.push(newCat);
    res.status(201).json(newCat);
  });

  app.put('/api/categories/:id', (req, res) => {
    const { id } = req.params;
    const index = categories.findIndex(c => c.id === id);
    if (index === -1) return res.status(404).json({ error: 'Category not found' });

    categories[index] = { ...categories[index], ...req.body };
    res.json(categories[index]);
  });

  app.delete('/api/categories/:id', (req, res) => {
    const { id } = req.params;
    categories = categories.filter(c => c.id !== id);
    res.json({ success: true });
  });

  // ORDERS API
  app.get('/api/orders', (req, res) => {
    res.json(orders);
  });

  app.post('/api/orders', (req, res) => {
    const { customerName, customerPhone, customerEmail, shippingAddress, city, shopName, paymentMethod, items, notes } = req.body;

    const subtotal = items.reduce((acc: number, item: any) => acc + (item.wholesalePrice * item.quantity), 0);
    const shippingFee = 0;
    const total = subtotal;

    const newOrder: Order = {
      id: 'ord-' + Date.now(),
      orderNumber: 'NH-ORD-' + Math.floor(1000 + Math.random() * 9000),
      customerName,
      customerPhone,
      customerEmail: customerEmail || 'customer@example.com',
      shippingAddress,
      city,
      shopName: shopName || '',
      paymentMethod: paymentMethod || 'Cash on Delivery',
      items,
      subtotal,
      shippingFee,
      discount: 0,
      total,
      status: 'Pending',
      createdAt: new Date().toISOString(),
      notes
    };

    orders.unshift(newOrder);

    // Update customer stats or add customer
    const existingCust = customers.find(c => c.phone === customerPhone || c.email === customerEmail);
    if (existingCust) {
      existingCust.totalOrders += 1;
      existingCust.totalSpent += total;
    } else {
      customers.push({
        id: 'cust-' + Date.now(),
        name: customerName,
        email: customerEmail || 'customer@example.com',
        phone: customerPhone,
        shopName,
        city,
        totalOrders: 1,
        totalSpent: total,
        isBlocked: false,
        createdAt: new Date().toISOString()
      });
    }

    res.status(201).json(newOrder);
  });

  app.patch('/api/orders/:id/status', (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    const order = orders.find(o => o.id === id);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    order.status = status;
    res.json(order);
  });

  // CUSTOMERS API
  app.get('/api/customers', (req, res) => {
    res.json(customers);
  });

  app.patch('/api/customers/:id/block', (req, res) => {
    const { id } = req.params;
    const customer = customers.find(c => c.id === id);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    customer.isBlocked = !customer.isBlocked;
    res.json(customer);
  });

  // REVIEWS API
  app.get('/api/reviews', (req, res) => {
    res.json(reviews);
  });

  app.post('/api/reviews', (req, res) => {
    const newRev: Review = {
      id: 'rev-' + Date.now(),
      productId: req.body.productId,
      customerName: req.body.customerName,
      rating: Number(req.body.rating) || 5,
      comment: req.body.comment,
      date: new Date().toISOString().split('T')[0],
      verifiedWholesaler: true
    };
    reviews.unshift(newRev);
    res.status(201).json(newRev);
  });

  // AUTH API
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    
    // Check for admin credentials
    if (email === 'admin@nafeeshosiery.com' || email === '03204344763' || password === 'admin123') {
      return res.json({
        user: {
          id: 'admin-1',
          name: 'Nafees Admin Owner',
          email: 'admin@nafeeshosiery.com',
          phone: '0320-4344763',
          role: 'admin',
          shopName: 'Nafees Hosiery Main Depot'
        },
        token: 'admin-jwt-token-nafees'
      });
    }

    // Customer login
    res.json({
      user: {
        id: 'user-' + Date.now(),
        name: email.split('@')[0] || 'Valued Wholesaler',
        email,
        phone: '0300-1234567',
        role: 'customer',
        shopName: 'Wholesale Trade Partner'
      },
      token: 'customer-jwt-token'
    });
  });

  // Vite development middleware vs Static Production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Nafees Hosiery server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
