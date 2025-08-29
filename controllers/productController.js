// controllers/productController.js
const { validationResult } = require('express-validator');
const Product = require('../models/Product');
const Category = require('../models/Category');
const cloudinary = require('../config/cloudinary');
const mongoose = require('mongoose');

const toDataURI = (file) => {
  // convert buffer to "data:<mimetype>;base64,<base64>" format
  return `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
};

exports.createProduct = async (req, res, next) => {
  try {
    // validation
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { name, description = '', price, stock, categoryId } = req.body;

    // category exist?
    const category = await Category.findById(categoryId);
    if (!category) return res.status(400).json({ message: 'Invalid categoryId' });

    let imageUrl = '';
    let imagePublicId = '';

    if (req.file) {
      const fileData = toDataURI(req.file);
      const uploaded = await cloudinary.uploader.upload(fileData, {
        folder: 'ecommerce/products',
        resource_type: 'image'
      });
      imageUrl = uploaded.secure_url;
      imagePublicId = uploaded.public_id;
    }

    const product = await Product.create({
      name,
      description,
      price: parseFloat(price),
      stock: parseInt(stock, 10),
      category: category._id,
      imageUrl,
      imagePublicId
    });

    const populated = await Product.findById(product._id).populate('category', 'name');
    res.status(201).json({ product: populated });
  } catch (err) { next(err); }
};

exports.updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description, price, stock, categoryId } = req.body;

    const product = await Product.findById(id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    if (categoryId) {
      const cat = await Category.findById(categoryId);
      if (!cat) return res.status(400).json({ message: 'Invalid categoryId' });
      product.category = cat._id;
    }

    if (name) product.name = name;
    if (description !== undefined) product.description = description;
    if (price !== undefined) product.price = parseFloat(price);
    if (stock !== undefined) product.stock = parseInt(stock, 10);

    // handle new image (replace old)
    if (req.file) {
      // upload new
      const fileData = toDataURI(req.file);
      const uploaded = await cloudinary.uploader.upload(fileData, {
        folder: 'ecommerce/products',
        resource_type: 'image'
      });

      // delete old
      if (product.imagePublicId) {
        try { await cloudinary.uploader.destroy(product.imagePublicId); } catch(e) { /* ignore */ }
      }

      product.imageUrl = uploaded.secure_url;
      product.imagePublicId = uploaded.public_id;
    }

    await product.save();
    const populated = await Product.findById(product._id).populate('category', 'name');
    res.json({ product: populated });
  } catch (err) { next(err); }
};

exports.deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const product = await Product.findById(id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    // delete image from Cloudinary if exists
    if (product.imagePublicId) {
      try { await cloudinary.uploader.destroy(product.imagePublicId); } catch (e) { /* ignore */ }
    }

    await product.deleteOne();
    res.json({ message: 'Product deleted' });
  } catch (err) { next(err); }
};

exports.getProductsAdmin = async (req, res, next) => {
  try {
    // simple pagination for admin
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit || '20', 10)));
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Product.find().populate('category', 'name').sort({ createdAt: -1 }).skip(skip).limit(limit),
      Product.countDocuments()
    ]);

    res.json({ page, limit, total, products: items });
  } catch (err) { next(err); }
};

exports.getProductByIdAdmin = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id).populate('category', 'name');
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json({ product });
  } catch (err) { next(err); }
};

exports.listProductsPublic = async (req, res, next) => {
  try {
    let { page = 1, limit = 20, minPrice, maxPrice, categoryId, categoryName, search, sortBy } = req.query;

    page = Math.max(1, parseInt(page, 10) || 1);
    limit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};

    // price filter
    const g = minPrice !== undefined && minPrice !== '' ? parseFloat(minPrice) : undefined;
    const l = maxPrice !== undefined && maxPrice !== '' ? parseFloat(maxPrice) : undefined;
    if (!isNaN(g) || !isNaN(l)) {
      filter.price = {};
      if (!isNaN(g)) filter.price.$gte = g;
      if (!isNaN(l)) filter.price.$lte = l;
      if (filter.price.$gte !== undefined && filter.price.$lte !== undefined && filter.price.$gte > filter.price.$lte) {
        // swap if user passed min > max
        const tmp = filter.price.$gte;
        filter.price.$gte = filter.price.$lte;
        filter.price.$lte = tmp;
      }
    }

    // search by name (case-insensitive substring)
    if (search) {
      filter.name = { $regex: search.trim(), $options: 'i' };
    }

    // category by id or name
    if (categoryId && mongoose.Types.ObjectId.isValid(categoryId)) {
      filter.category = categoryId;
    } else if (categoryName) {
      const cat = await Category.findOne({ name: categoryName.trim() });
      if (cat) filter.category = cat._id;
      // if not found, we leave filter.category undefined -> no category filtering
    }

    // sorting
    let sort = { createdAt: -1 };
    if (sortBy) {
      if (sortBy === 'price_asc') sort = { price: 1 };
      else if (sortBy === 'price_desc') sort = { price: -1 };
      else if (sortBy === 'name_asc') sort = { name: 1 };
      else if (sortBy === 'name_desc') sort = { name: -1 };
    }

    const [products, total] = await Promise.all([
      Product.find(filter).populate('category', 'name').sort(sort).skip(skip).limit(limit),
      Product.countDocuments(filter)
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));
    res.json({ page, limit, total, totalPages, products });
  } catch (err) {
    next(err);
  }
};

exports.getProductPublic = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id).populate('category', 'name');
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json({ product });
  } catch (err) {
    next(err);
  }
};
