// models/Product.js
const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  price: { type: Number, required: true },
  stock: { type: Number, required: true, default: 0 },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
  imageUrl: { type: String, default: '' },
  imagePublicId: { type: String, default: '' } // to delete/update Cloudinary image later
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);
