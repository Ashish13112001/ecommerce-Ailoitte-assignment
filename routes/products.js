// routes/products.js
const express = require('express');
const { body, param } = require('express-validator');
const multer = require('multer');
const router = express.Router();

const {
  createProduct,
  updateProduct,
  deleteProduct,
  getProductsAdmin,
  getProductByIdAdmin,
  listProductsPublic,
  getProductPublic 
} = require('../controllers/productController');

const { protect } = require('../middlewares/auth');
const { authorize } = require('../middlewares/roles');

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_IMAGE_SIZE_BYTES || '5242880', 10) }
});


/**
 * @swagger
 * /api/products/public:
 *   get:
 *     summary: Get all products (public, paginated + filters)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           example: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           example: 20
 *       - in: query
 *         name: minPrice
 *         schema:
 *           type: number
 *           example: 100
 *       - in: query
 *         name: maxPrice
 *         schema:
 *           type: number
 *           example: 500
 *       - in: query
 *         name: categoryId
 *         schema:
 *           type: string
 *           example: 64f7a1d5a4b3c2d9a1b2c3d4
 *       - in: query
 *         name: categoryName
 *         schema:
 *           type: string
 *           example: Electronics
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *           example: iphone
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [price_asc, price_desc, name_asc, name_desc]
 *     responses:
 *       200:
 *         description: Public list of products
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 page:
 *                   type: integer
 *                 limit:
 *                   type: integer
 *                 total:
 *                   type: integer
 *                 totalPages:
 *                   type: integer
 *                 products:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Product'
 *       401:
 *         $ref: '#/components/schemas/ErrorResponse'
 */

router.get('/public', protect, listProductsPublic);

/**
 * @swagger
 * /api/products/public/{id}:
 *   get:
 *     summary: Get a product by ID (public)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Product ID
 *     responses:
 *       200:
 *         description: Product found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 product:
 *                   $ref: '#/components/schemas/Product'
 *       404:
 *         $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/public/:id', protect, getProductPublic);


/**
 * @swagger
 * tags:
 *   name: Products
 *   description: Product management (Admin only)
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Product:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         name:
 *           type: string
 *           example: iPhone 15
 *         description:
 *           type: string
 *           example: Latest iPhone with A17 chip
 *         price:
 *           type: number
 *           example: 999.99
 *         stock:
 *           type: integer
 *           example: 20
 *         category:
 *           type: object
 *           properties:
 *             _id:
 *               type: string
 *             name:
 *               type: string
 *               example: Electronics
 *         imageUrl:
 *           type: string
 *           example: "https://res.cloudinary.com/demo/image/upload/v1724938293/iphone15.png"
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */

/**
 * @swagger
 * /api/products:
 *   post:
 *     summary: Create a new product
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - price
 *               - stock
 *               - categoryId
 *             properties:
 *               name:
 *                 type: string
 *                 example: iPhone 15
 *               description:
 *                 type: string
 *                 example: Latest iPhone with A17 chip
 *               price:
 *                 type: number
 *                 example: 999.99
 *               stock:
 *                 type: integer
 *                 example: 20
 *               categoryId:
 *                 type: string
 *                 description: MongoDB category ID
 *                 example: 64f7a1d5a4b3c2d9a1b2c3d4
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Product created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 product:
 *                   $ref: '#/components/schemas/Product'
 *       400:
 *         $ref: '#/components/schemas/ErrorResponse'
 */
// Admin create
router.post(
  '/',
  protect,
  authorize('admin'),
  upload.single('image'),
  [
    body('name').notEmpty().withMessage('name is required'),
    body('price').isFloat({ gt: 0 }).withMessage('price must be positive number'),
    body('stock').isInt({ min: 0 }).withMessage('stock must be a non-negative integer'),
    body('categoryId').notEmpty().withMessage('categoryId required').isMongoId().withMessage('invalid categoryId'),
  ],
  createProduct
);


/**
 * @swagger
 * /api/products/{id}:
 *   put:
 *     summary: Update a product
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Product ID
 *     requestBody:
 *       required: false
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: iPhone 15 Pro
 *               description:
 *                 type: string
 *                 example: Updated description
 *               price:
 *                 type: number
 *                 example: 1099.99
 *               stock:
 *                 type: integer
 *                 example: 30
 *               categoryId:
 *                 type: string
 *                 description: MongoDB category ID
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Product updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 product:
 *                   $ref: '#/components/schemas/Product'
 *       404:
 *         $ref: '#/components/schemas/ErrorResponse'
 */
// Admin update
router.put(
  '/:id',
  protect,
  authorize('admin'),
  upload.single('image'),
  [
    param('id').isMongoId().withMessage('invalid product id'),
    // fields optional so not forcing them here
  ],
  updateProduct
);

/**
 * @swagger
 * /api/products/{id}:
 *   delete:
 *     summary: Delete a product
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Product ID
 *     responses:
 *       200:
 *         description: Product deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Product deleted
 *       404:
 *         $ref: '#/components/schemas/ErrorResponse'
 */
router.delete('/:id', protect, authorize('admin'), [ param('id').isMongoId().withMessage('invalid product id') ], deleteProduct);


/**
 * @swagger
 * /api/products:
 *   get:
 *     summary: Get all products (paginated)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           example: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           example: 20
 *     responses:
 *       200:
 *         description: List of products
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 page:
 *                   type: integer
 *                 limit:
 *                   type: integer
 *                 total:
 *                   type: integer
 *                 products:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Product'
 */
// Admin list & single
router.get('/', protect, authorize('admin'), getProductsAdmin);

/**
 * @swagger
 * /api/products/{id}:
 *   get:
 *     summary: Get a product by ID
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Product ID
 *     responses:
 *       200:
 *         description: Product found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 product:
 *                   $ref: '#/components/schemas/Product'
 *       404:
 *         $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/:id', protect, authorize('admin'), getProductByIdAdmin);

module.exports = router;
