import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { requireUser } from '../middleware/auth.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';

const router = Router();

router.post('/payment-order', requireUser, async (request, response, next) => {
  try {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!keyId || !keySecret) return response.status(503).json({ message: 'Online payments are not configured on the API. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env, then restart the API.' });
    const items = request.body.items;
    if (!Array.isArray(items) || !items.length) return response.status(400).json({ message: 'Your bag is empty.' });
    const ids = items.map((item) => item.productId).filter((id) => mongoose.isValidObjectId(id));
    const products = await Product.find({ _id: { $in: ids }, isActive: true }).lean();
    const total = items.reduce((sum, item) => { const product = products.find((entry) => String(entry._id) === item.productId); return sum + (product ? product.price * item.quantity : 0); }, 0);
    if (!total || products.length !== new Set(ids).size) return response.status(400).json({ message: 'One or more products are unavailable.' });
    const razorResponse = await fetch('https://api.razorpay.com/v1/orders', { method: 'POST', headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ amount: total * 100, currency: 'INR', receipt: `mom_${Date.now()}` }) });
    const razorOrder = await razorResponse.json();
    if (!razorResponse.ok) {
      console.error('Razorpay order creation failed:', razorOrder?.error?.code || razorResponse.status);
      return response.status(502).json({ message: 'Razorpay could not start payment. Check the API key pair and that the account is enabled for this payment mode.' });
    }
    return response.json({ keyId, order: razorOrder });
  } catch (error) { return next(error); }
});

router.post('/', requireUser, async (request, response, next) => {
  const { items, shippingAddress, razorpay } = request.body;
  if (razorpay) {
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!keySecret || !razorpay.orderId || !razorpay.paymentId || !razorpay.signature) return response.status(400).json({ message: 'Payment verification details are missing.' });
    const expected = createHmac('sha256', keySecret).update(`${razorpay.orderId}|${razorpay.paymentId}`).digest('hex');
    if (expected.length !== razorpay.signature.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(razorpay.signature))) return response.status(400).json({ message: 'Payment verification failed.' });
  }
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) {
    return response.status(400).json({ message: 'Your bag must contain between 1 and 30 products.' });
  }
  if (typeof shippingAddress !== 'string' || shippingAddress.trim().length < 8 || shippingAddress.trim().length > 400) {
    return response.status(400).json({ message: 'Enter a complete delivery address (8–400 characters).' });
  }

  const quantities = new Map();
  for (const item of items) {
    if (!item || !mongoose.isValidObjectId(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10) {
      return response.status(400).json({ message: 'One or more bag items are invalid.' });
    }
    quantities.set(item.productId, (quantities.get(item.productId) || 0) + item.quantity);
  }
  if ([...quantities.values()].some((quantity) => quantity > 10)) {
    return response.status(400).json({ message: 'Maximum quantity is 10 per product.' });
  }

  const stockReserved = [];
  try {
    const products = await Product.find({ _id: { $in: [...quantities.keys()] }, isActive: true }).lean();
    if (products.length !== quantities.size) return response.status(409).json({ message: 'A product in your bag is no longer available. Please refresh your bag.' });

    const orderItems = [];
    for (const product of products) {
      const quantity = quantities.get(String(product._id));
      const updated = await Product.findOneAndUpdate(
        { _id: product._id, isActive: true, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { new: true },
      );
      if (!updated) {
        for (const reserved of stockReserved) await Product.updateOne({ _id: reserved.id }, { $inc: { stock: reserved.quantity } });
        return response.status(409).json({ message: `${product.name} has insufficient stock. Please refresh your bag.` });
      }
      stockReserved.push({ id: product._id, quantity });
      orderItems.push({ product: product._id, name: product.name, sku: product.sku, image: product.image, quantity, unitPrice: product.price });
    }

    const total = orderItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const order = await Order.create({
      orderNumber: `MOM-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`,
      user: request.user.id,
      status: 'pending',
      total,
      currency: 'INR',
      paymentMethod: razorpay ? 'razorpay' : 'cash_on_delivery',
      paymentStatus: razorpay ? 'paid' : 'due',
      shippingAddress: shippingAddress.trim(),
      items: orderItems,
    });
    return response.status(201).json({ order: { id: String(order._id), orderNumber: order.orderNumber, total: order.total, currency: order.currency, status: order.status, paymentMethod: order.paymentMethod } });
  } catch (error) {
    for (const reserved of stockReserved) await Product.updateOne({ _id: reserved.id }, { $inc: { stock: reserved.quantity } }).catch(() => {});
    return next(error);
  }
});

export default router;
